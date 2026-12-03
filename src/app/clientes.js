import React, { useCallback, useState } from 'react';
import { View, Text, FlatList, RefreshControl, StyleSheet } from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import Tela from '../components/Tela';
import Botao from '../components/Botao';
import AcoesCard from '../components/AcoesCard';
import EstadoVazio from '../components/EstadoVazio';
import { cores, raio, sombra } from '../config/theme';
import { listarClientes, excluirCliente } from '../services/cadastrosService';
import { mensagemDeErro } from '../utils/erros';
import { alerta, confirmar } from '../utils/alerta';

export default function ClientesScreen() {
  const router = useRouter();
  const [itens, setItens] = useState([]);
  const [carregando, setCarregando] = useState(false);
  const [excluindoId, setExcluindoId] = useState(null);

  const carregar = useCallback(async () => {
    try {
      setCarregando(true);
      setItens(await listarClientes());
    } catch (e) {
      await alerta('Erro ao carregar clientes', mensagemDeErro(e));
    } finally {
      setCarregando(false);
    }
  }, []);
  useFocusEffect(useCallback(() => { carregar(); }, [carregar]));

  const handleExcluir = async (cliente) => {
    const ok = await confirmar('Excluir cliente', `Deseja excluir "${cliente.nome}"? Esta ação não pode ser desfeita.`, 'Excluir');
    if (!ok) return;
    try {
      setExcluindoId(cliente.id);
      await excluirCliente(cliente.id);
      await carregar();
    } catch (e) {
      await alerta('Não foi possível excluir', mensagemDeErro(e));
    } finally {
      setExcluindoId(null);
    }
  };

  return (
    <Tela>
      <FlatList
        data={itens}
        keyExtractor={(i) => String(i.id)}
        contentContainerStyle={{ padding: 20, gap: 14 }}
        refreshControl={<RefreshControl refreshing={carregando} onRefresh={carregar} tintColor={cores.primary} />}
        ListEmptyComponent={!carregando ? <EstadoVazio texto="Nenhum cliente cadastrado ainda." /> : null}
        renderItem={({ item }) => (
          <View style={[s.card, excluindoId === item.id && { opacity: 0.5 }]}>
            <View style={s.topo}>
              <Text style={s.nome} numberOfLines={1}>{item.nome}</Text>
              <AcoesCard
                desabilitado={excluindoId !== null}
                onEditar={() => router.push({ pathname: '/cliente', params: { id: String(item.id) } })}
                onExcluir={() => handleExcluir(item)}
              />
            </View>
            <View style={s.linha}><Ionicons name="call-outline" size={16} color={cores.muted} /><Text style={s.info}>{item.telefone}</Text></View>
            {item.email ? <View style={s.linha}><Ionicons name="mail-outline" size={16} color={cores.muted} /><Text style={s.info}>{item.email}</Text></View> : null}
            {item.endereco ? <View style={s.linha}><Ionicons name="location-outline" size={16} color={cores.muted} /><Text style={s.info}>{item.endereco}</Text></View> : null}
          </View>
        )}
      />
      <View style={s.rodape}>
        <Botao titulo="+ Novo cliente" onPress={() => router.push('/cliente')} />
      </View>
    </Tela>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: cores.card, borderRadius: raio.lg, padding: 18, gap: 6, ...sombra },
  topo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 4 },
  nome: { flex: 1, fontSize: 18, fontWeight: '800', color: cores.text },
  linha: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  info: { fontSize: 15, color: cores.muted, flex: 1 },
  rodape: { padding: 20, borderTopWidth: 1, borderTopColor: cores.border, backgroundColor: cores.bg },
});
