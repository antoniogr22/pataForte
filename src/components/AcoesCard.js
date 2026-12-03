import React from 'react';
import { View, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { cores } from '../config/theme';

// Botões de editar e excluir (lixeira) para os cards das listas
export default function AcoesCard({ onEditar, onExcluir, desabilitado, vertical = false }) {
  return (
    <View style={[s.linha, vertical && s.vertical]}>
      <Pressable
        onPress={onEditar}
        disabled={desabilitado}
        hitSlop={6}
        accessibilityLabel="Editar"
        style={({ pressed }) => [s.botao, { backgroundColor: cores.primarySoft }, pressed && { opacity: 0.7 }]}
      >
        <Ionicons name="create-outline" size={22} color={cores.primary} />
      </Pressable>
      <Pressable
        onPress={onExcluir}
        disabled={desabilitado}
        hitSlop={6}
        accessibilityLabel="Excluir"
        style={({ pressed }) => [s.botao, { backgroundColor: cores.dangerSoft }, pressed && { opacity: 0.7 }]}
      >
        <Ionicons name="trash-outline" size={22} color={cores.danger} />
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  linha: { flexDirection: 'row', gap: 10 },
  vertical: { flexDirection: 'column' },
  botao: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
});
