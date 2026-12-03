import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, Pressable, ActivityIndicator, StyleSheet } from 'react-native';
import { useRouter, useLocalSearchParams, useNavigation } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';

import Tela from '../components/Tela';
import Avatar from '../components/Avatar';
import Seletor from '../components/Seletor';
import Campo from '../components/Campo';
import Botao from '../components/Botao';
import { cores, raio, sombra } from '../config/theme';
import { listarClientes, buscarAnimal, salvarAnimal } from '../services/cadastrosService';
import { enviarFotoAnimal, removerFotoPorUrl } from '../services/storageService';
import { mensagemDeErro } from '../utils/erros';
import { alerta } from '../utils/alerta';

const ESPECIES = [{ id: 'cão', label: 'Cão' }, { id: 'gato', label: 'Gato' }];

// Cria um animal novo ou, com ?id=, edita o existente (dados, tutor e foto).
// Também aceita ?clienteId= para já abrir com o cliente selecionado (vindo do agendamento).
export default function AnimalScreen() {
  const router = useRouter();
  const navigation = useNavigation();
  const params = useLocalSearchParams(); // params chegam como string
  const id = params.id ? Number(params.id) : null;
  const editando = !!id;
  const clienteInicial = params.clienteId ? Number(params.clienteId) : null;

  const [clientes, setClientes] = useState([]);
  const [clienteId, setClienteId] = useState(clienteInicial);
  const [nome, setNome] = useState('');
  const [especie, setEspecie] = useState(null);
  const [raca, setRaca] = useState('');
  const [idade, setIdade] = useState('');
  const [fotoAtualUrl, setFotoAtualUrl] = useState(null); // foto que já está salva
  const [foto, setFoto] = useState(null);                 // nova foto escolhida (asset do picker)
  const [fotoRemovida, setFotoRemovida] = useState(false);
  const [carregando, setCarregando] = useState(editando);
  const [salvando, setSalvando] = useState(false);
  const [tentou, setTentou] = useState(false);

  useEffect(() => {
    listarClientes().then(setClientes).catch((e) => alerta('Erro', mensagemDeErro(e)));
  }, []);

  useEffect(() => {
    navigation.setOptions({ title: editando ? 'Editar animal' : 'Novo animal' });
    if (!editando) return;
    buscarAnimal(id)
      .then((a) => {
        setClienteId(a.cliente_id);
        setNome(a.nome);
        setEspecie(a.especie);
        setRaca(a.raca || '');
        setIdade(a.idade != null ? String(a.idade) : '');
        setFotoAtualUrl(a.foto_url || null);
      })
      .catch((e) => alerta('Erro ao carregar animal', mensagemDeErro(e)))
      .finally(() => setCarregando(false));
  }, [id]);

  // Foto exibida: a nova (se escolhida) > a salva (se não foi removida) > nenhuma
  const fotoExibida = foto?.uri ?? (fotoRemovida ? null : fotoAtualUrl);

  const escolherFoto = async () => {
    try {
      const r = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.6,
        base64: true,
      });
      if (!r.canceled && r.assets?.length) {
        setFoto(r.assets[0]);
        setFotoRemovida(false);
      }
    } catch (e) {
      await alerta('Não foi possível abrir a galeria', mensagemDeErro(e));
    }
  };

  const removerFoto = () => {
    setFoto(null);
    setFotoRemovida(true);
  };

  // Regra 2: sem cliente selecionado o animal não pode ser salvo
  const handleSalvar = async () => {
    setTentou(true);
    let novaUrl = null;
    try {
      setSalvando(true);

      // valor final da coluna foto_url
      let fotoUrlFinal = fotoAtualUrl;
      if (foto) {
        novaUrl = await enviarFotoAnimal(foto);
        fotoUrlFinal = novaUrl;
      } else if (fotoRemovida) {
        fotoUrlFinal = null;
      }

      await salvarAnimal({ id: editando ? id : undefined, clienteId, nome, especie, raca, idade, fotoUrl: fotoUrlFinal });

      // salvou: agora é seguro apagar a foto antiga do bucket (se foi trocada ou removida)
      if (editando && fotoAtualUrl && fotoUrlFinal !== fotoAtualUrl) {
        await removerFotoPorUrl(fotoAtualUrl);
      }

      await alerta(editando ? 'Animal atualizado' : 'Animal cadastrado', editando ? `${nome} foi atualizado.` : `${nome} foi vinculado ao cliente.`);
      router.back();
    } catch (e) {
      // falhou depois do upload: não deixa arquivo órfão no bucket
      if (novaUrl) await removerFotoPorUrl(novaUrl);
      await alerta('Não foi possível salvar', mensagemDeErro(e));
    } finally {
      setSalvando(false);
    }
  };

  return (
    <Tela>
      {carregando ? (
        <ActivityIndicator size="large" color={cores.primary} style={{ marginTop: 60 }} />
      ) : (
        <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
          <View style={s.card}>
            <View style={s.fotoBloco}>
              <Avatar uri={fotoExibida} size={104} />
              <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
                <Botao
                  titulo={fotoExibida ? 'Trocar foto' : 'Adicionar foto'}
                  variante="secundario"
                  onPress={escolherFoto}
                  style={{ minHeight: 44 }}
                />
                {fotoExibida ? <Botao titulo="Remover" variante="secundario" onPress={removerFoto} style={{ minHeight: 44 }} /> : null}
              </View>
            </View>

            <Seletor
              label="Cliente responsável *"
              placeholder="Selecione o cliente"
              itens={clientes.map((c) => ({ id: c.id, titulo: c.nome, subtitulo: c.telefone }))}
              valorId={clienteId}
              onSelect={setClienteId}
              erro={tentou && !clienteId ? 'O cliente é obrigatório.' : null}
              vazioTexto="Nenhum cliente cadastrado. Cadastre em Cadastros > Clientes."
            />
            <Campo label="Nome do animal *" value={nome} onChangeText={setNome} placeholder="Ex.: Thor" />

            <Text style={s.label}>Espécie *</Text>
            <View style={s.especies}>
              {ESPECIES.map((e) => (
                <Pressable key={e.id} onPress={() => setEspecie(e.id)} style={[s.especie, especie === e.id && s.especieAtiva]}>
                  <Text style={[s.especieTxt, especie === e.id && { color: '#fff' }]}>{e.label}</Text>
                </Pressable>
              ))}
            </View>

            <Campo label="Raça" value={raca} onChangeText={setRaca} placeholder="Ex.: Poodle" />
            <Campo
              label="Idade (anos)"
              value={idade}
              onChangeText={(t) => setIdade(t.replace(/\D/g, ''))}
              keyboardType="number-pad"
              maxLength={2}
              placeholder="Ex.: 3"
            />

            <Botao
              titulo={editando ? 'Salvar alterações' : 'Salvar animal'}
              onPress={handleSalvar}
              loading={salvando}
              disabled={!clienteId || !nome.trim() || !especie}
            />
          </View>
        </ScrollView>
      )}
    </Tela>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: cores.card, borderRadius: raio.lg, padding: 20, ...sombra },
  fotoBloco: { alignItems: 'center', marginBottom: 22 },
  label: { fontSize: 14, fontWeight: '600', color: cores.text, marginBottom: 8 },
  especies: { flexDirection: 'row', gap: 12, marginBottom: 18 },
  especie: { flex: 1, minHeight: 52, borderRadius: raio.md, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: cores.border },
  especieAtiva: { backgroundColor: cores.primary, borderColor: cores.primary },
  especieTxt: { fontWeight: '700', fontSize: 16, color: cores.text },
});
