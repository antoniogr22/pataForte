import { supabase } from './supabase';
import { ErroNegocio } from '../utils/erros';
import { removerFotoPorUrl } from './storageService';

const emailValido = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

// Exclui um registro por id. Trata o erro de chave estrangeira (23503) com uma
// mensagem amigável e detecta o caso "0 linhas excluídas" (policy de DELETE ausente).
async function excluirPorId(tabela, id, mensagemEmUso) {
  const { data, error } = await supabase.from(tabela).delete().eq('id', id).select('id');
  if (error) {
    if (error.code === '23503') throw new ErroNegocio('EM_USO', mensagemEmUso);
    throw error;
  }
  if (!data || data.length === 0) {
    throw new ErroNegocio(
      'NAO_EXCLUIDO',
      'Não foi possível excluir: o registro não existe mais ou falta a policy de DELETE no Supabase.'
    );
  }
}

// ---------------- CLIENTES ----------------
export async function listarClientes() {
  const { data, error } = await supabase.from('clientes').select('id, nome, telefone, endereco, email').order('nome');
  if (error) throw error;
  return data;
}

export async function buscarCliente(id) {
  const { data, error } = await supabase.from('clientes').select('id, nome, telefone, endereco, email').eq('id', id).single();
  if (error) throw error;
  return data;
}

// Cria (sem id) ou atualiza (com id) um cliente
export async function salvarCliente({ id, nome, telefone, endereco, email }) {
  if (!nome?.trim()) throw new ErroNegocio('NOME_OBRIGATORIO', 'Informe o nome do cliente.');
  if (!telefone?.trim()) throw new ErroNegocio('TELEFONE_OBRIGATORIO', 'Informe o telefone do cliente.');
  if (email?.trim() && !emailValido(email.trim())) throw new ErroNegocio('EMAIL_INVALIDO', 'Informe um e-mail válido.');

  const registro = {
    nome: nome.trim(),
    telefone: telefone.trim(),
    endereco: endereco?.trim() || null,
    email: email?.trim() || null,
  };
  const consulta = id
    ? supabase.from('clientes').update(registro).eq('id', id)
    : supabase.from('clientes').insert(registro);
  const { data, error } = await consulta.select().single();
  if (error) {
    if (error.code === '23505') throw new ErroNegocio('EMAIL_DUPLICADO', 'Já existe um cliente com este e-mail.');
    throw error;
  }
  return data;
}

export async function excluirCliente(id) {
  await excluirPorId('clientes', id, 'Não é possível excluir este cliente pois existem animais ou agendamentos associados a ele.');
}

// ---------------- ANIMAIS ----------------
export async function listarAnimais() {
  const { data, error } = await supabase
    .from('animais')
    .select('id, nome, especie, raca, idade, foto_url, clientes(nome)')
    .order('nome');
  if (error) throw error;
  return data;
}

export async function listarAnimaisPorCliente(clienteId) {
  const { data, error } = await supabase
    .from('animais')
    .select('id, nome, especie, raca, foto_url')
    .eq('cliente_id', clienteId)
    .order('nome');
  if (error) throw error;
  return data;
}

export async function buscarAnimal(id) {
  const { data, error } = await supabase
    .from('animais')
    .select('id, cliente_id, nome, especie, raca, idade, foto_url')
    .eq('id', id)
    .single();
  if (error) throw error;
  return data;
}

// Cria (sem id) ou atualiza (com id) um animal.
// Regra 2: todo animal precisa de um cliente (validado aqui e no banco: NOT NULL + FK).
// fotoUrl é o valor FINAL da coluna foto_url (string para manter/trocar, null para remover).
export async function salvarAnimal({ id, clienteId, nome, especie, raca, idade, fotoUrl }) {
  if (!clienteId) throw new ErroNegocio('CLIENTE_OBRIGATORIO', 'Selecione o cliente responsável pelo animal.');
  if (!nome?.trim()) throw new ErroNegocio('NOME_OBRIGATORIO', 'Informe o nome do animal.');
  if (!especie) throw new ErroNegocio('ESPECIE_OBRIGATORIA', 'Informe a espécie do animal.');

  const registro = {
    cliente_id: clienteId,
    nome: nome.trim(),
    especie,
    raca: raca?.trim() || null,
    idade: idade === '' || idade == null ? null : Number(idade),
    foto_url: fotoUrl || null,
  };
  const consulta = id
    ? supabase.from('animais').update(registro).eq('id', id)
    : supabase.from('animais').insert(registro);
  const { data, error } = await consulta.select().single();
  if (error) throw error;
  return data;
}

// Exclui o animal e, se a exclusão der certo, apaga a foto dele do bucket.
export async function excluirAnimal(id) {
  const { data: animal } = await supabase.from('animais').select('foto_url').eq('id', id).maybeSingle();
  await excluirPorId('animais', id, 'Não é possível excluir este animal pois já possui agendamentos ou histórico.');
  if (animal?.foto_url) await removerFotoPorUrl(animal.foto_url);
}

// ---------------- SERVIÇOS ----------------
export async function listarServicos({ incluirInativos = false } = {}) {
  let query = supabase.from('servicos').select('id, nome, descricao, valor, ativo').order('nome');
  if (!incluirInativos) query = query.eq('ativo', true);
  const { data, error } = await query;
  if (error) throw error;
  return data;
}

export async function buscarServico(id) {
  const { data, error } = await supabase.from('servicos').select('id, nome, descricao, valor, ativo').eq('id', id).single();
  if (error) throw error;
  return data;
}

// Cria (sem id) ou atualiza (com id) um serviço. Aqui se controla o valor cobrado.
export async function salvarServico({ id, nome, descricao, valor, ativo = true }) {
  if (!nome?.trim()) throw new ErroNegocio('NOME_OBRIGATORIO', 'Informe o nome do serviço.');
  if (!Number.isFinite(valor) || valor < 0) throw new ErroNegocio('VALOR_INVALIDO', 'Informe um valor válido (ex.: 50,00).');

  const registro = { nome: nome.trim(), descricao: descricao?.trim() || null, valor, ativo };
  const consulta = id
    ? supabase.from('servicos').update(registro).eq('id', id)
    : supabase.from('servicos').insert(registro);
  const { data, error } = await consulta.select().single();
  if (error) {
    if (error.code === '23505') throw new ErroNegocio('NOME_DUPLICADO', 'Já existe um serviço com este nome.');
    throw error;
  }
  return data;
}

export async function excluirServico(id) {
  await excluirPorId(
    'servicos',
    id,
    'Não é possível excluir este serviço pois já possui agendamentos ou histórico. Se quiser tirá-lo do agendamento, edite e desative o serviço.'
  );
}
