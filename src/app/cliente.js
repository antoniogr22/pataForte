import React, { useEffect, useState } from 'react';
import { View, ScrollView, ActivityIndicator, StyleSheet } from 'react-native';
import { useRouter, useLocalSearchParams, useNavigation } from 'expo-router';

import Tela from '../components/Tela';
import Campo from '../components/Campo';
import Botao from '../components/Botao';
import { cores, raio, sombra } from '../config/theme';
import { buscarCliente, salvarCliente } from '../services/cadastrosService';
import { mensagemDeErro } from '../utils/erros';
import { alerta } from '../utils/alerta';

// Cria um cliente novo ou, com ?id=, edita os dados do cliente existente
export default function ClienteScreen() {
  const router = useRouter();
  const navigation = useNavigation();
  const { id } = useLocalSearchParams();
  const editando = !!id;

  const [nome, setNome] = useState('');
  const [telefone, setTelefone] = useState('');
  const [endereco, setEndereco] = useState('');
  const [email, setEmail] = useState('');
  const [carregando, setCarregando] = useState(editando);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    navigation.setOptions({ title: editando ? 'Editar cliente' : 'Novo cliente' });
    if (!editando) return;
    buscarCliente(Number(id))
      .then((c) => {
        setNome(c.nome);
        setTelefone(c.telefone);
        setEndereco(c.endereco || '');
        setEmail(c.email || '');
      })
      .catch((e) => alerta('Erro ao carregar cliente', mensagemDeErro(e)))
      .finally(() => setCarregando(false));
  }, [id]);

  const handleSalvar = async () => {
    try {
      setSalvando(true);
      await salvarCliente({ id: editando ? Number(id) : undefined, nome, telefone, endereco, email });
      await alerta(editando ? 'Cliente atualizado' : 'Cliente cadastrado', `${nome} foi ${editando ? 'atualizado' : 'adicionado'}.`);
      router.back();
    } catch (e) {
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
            <Campo label="Nome *" value={nome} onChangeText={setNome} placeholder="Ex.: Maria Silva" />
            <Campo label="Telefone *" value={telefone} onChangeText={setTelefone} keyboardType="phone-pad" placeholder="(51) 99999-0000" />
            <Campo label="Endereço" value={endereco} onChangeText={setEndereco} placeholder="Rua, número, bairro" />
            <Campo label="E-mail" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" placeholder="cliente@email.com" />
            <Botao
              titulo={editando ? 'Salvar alterações' : 'Salvar cliente'}
              onPress={handleSalvar}
              loading={salvando}
              disabled={!nome.trim() || !telefone.trim()}
            />
          </View>
        </ScrollView>
      )}
    </Tela>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: cores.card, borderRadius: raio.lg, padding: 20, ...sombra },
});
