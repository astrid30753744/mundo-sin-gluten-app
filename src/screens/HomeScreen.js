import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, Image, Dimensions } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { C, SHADOW } from '../theme';
import { getStats, checkHealth } from '../services/api';

const W = Dimensions.get('window').width;

// Tus Colores de Marca
const VERDE_OLIVA = '#7D8D4A';
const NARANJA_MSG = '#F28D35';

export default function HomeScreen({ navigation }) {
  const [stats, setStats] = useState({ totalProductos: 0, totalListas: 0 });
  const [online, setOnline] = useState(false);

  useEffect(() => {
    load();
    const u = navigation.addListener('focus', load);
    return u;
  }, []);

  async function load() {
    try { await checkHealth(); setOnline(true); const d = await getStats(); if (d.ok) setStats(d); }
    catch (e) { setOnline(false); }
  }

  return (
    <View style={s.container}>
      {/* HEADER CON TU VERDE OLIVA */}
      <View style={[s.header, { backgroundColor: VERDE_OLIVA }]}>
        <View style={s.headerRow}>
          <Image source={require('../../assets/logo.jpg')} style={s.logo} />
          <View style={{ flex: 1 }}>
            <Text style={s.brand}>Mundo Sin Gluten</Text>
            <Text style={s.brandSub}>100% SEGUROS Y ARTESANALES</Text>
          </View>
          <View style={[s.badge, online ? s.badgeOn : s.badgeOff]}>
            <View style={[s.dot, { backgroundColor: online ? '#43A047' : '#E53935' }]} />
          </View>
        </View>
      </View>

      <ScrollView style={s.scroll} contentContainerStyle={s.scrollInner} showsVerticalScrollIndicator={false}>
        {/* STATS CON BORDES REDONDEADOS (TIPO INSTAGRAM) */}
        <View style={s.statsRow}>
          <View style={[s.statCard, { borderLeftWidth: 4, borderLeftColor: NARANJA_MSG }]}>
            <Text style={[s.statNum, { color: NARANJA_MSG }]}>{stats.totalProductos}</Text>
            <Text style={s.statLabel}>Productos</Text>
          </View>
          <View style={[s.statCard, { borderLeftWidth: 4, borderLeftColor: VERDE_OLIVA }]}>
            <Text style={[s.statNum, { color: VERDE_OLIVA }]}>{stats.totalListas}</Text>
            <Text style={s.statLabel}>Listas</Text>
          </View>
        </View>

        {/* BOTÓN PRINCIPAL NARANJA */}
        <TouchableOpacity 
          style={[s.mainBtn, { backgroundColor: NARANJA_MSG }]} 
          activeOpacity={0.85} 
          onPress={() => navigation.navigate('Scan')}
        >
          <View style={s.mainBtnIcon}>
            <Feather name="camera" size={28} color="#fff" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.mainBtnTitle}>Escanear producto</Text>
            <Text style={s.mainBtnDesc}>IA extrae precios al instante</Text>
          </View>
          <Feather name="arrow-right" size={22} color="rgba(255,255,255,0.7)" />
        </TouchableOpacity>

        {/* ACCIONES */}
        <Text style={s.section}>GESTIÓN DEL NEGOCIO</Text>
        <View style={s.grid}>
          {[
            { icon: 'edit-3', label: 'Carga manual', color: VERDE_OLIVA, screen: 'Manual' },
            { icon: 'clock', label: 'Ver Historial', color: VERDE_OLIVA, screen: 'History' },
            { icon: 'file-text', label: 'Importar CSV', color: '#666', screen: 'CSV' },
            { icon: 'settings', label: 'Ajustes', color: '#666', screen: 'Config' },
          ].map((item, i) => (
            <TouchableOpacity key={i} style={s.actionCard} onPress={() => navigation.navigate(item.screen)}>
              <View style={[s.actionIcon, { backgroundColor: item.color + '15' }]}>
                <Feather name={item.icon} size={22} color={item.color} />
              </View>
              <Text style={s.actionLabel}>{item.label}</Text>
              <Feather name="chevron-right" size={16} color="#CCC" />
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8F9FA' },
  header: { paddingTop: 60, paddingBottom: 30, paddingHorizontal: 20, borderBottomLeftRadius: 30, borderBottomRightRadius: 30 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  logo: { width: 55, height: 55, borderRadius: 15, borderWidth: 2, borderColor: '#fff' },
  brand: { fontSize: 22, fontWeight: '900', color: '#fff' },
  brandSub: { fontSize: 10, color: 'rgba(255,255,255,0.8)', fontWeight: 'bold', letterSpacing: 1 },
  badge: { padding: 8, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.2)' },
  dot: { width: 8, height: 8, borderRadius: 4 },

  scrollInner: { padding: 20 },
  statsRow: { flexDirection: 'row', gap: 15, marginBottom: 25 },
  statCard: { flex: 1, backgroundColor: '#fff', borderRadius: 25, padding: 15, elevation: 3 },
  statNum: { fontSize: 22, fontWeight: 'bold' },
  statLabel: { fontSize: 11, color: '#999', marginTop: 2, fontWeight: '600' },

  mainBtn: { borderRadius: 28, padding: 20, flexDirection: 'row', alignItems: 'center', gap: 15, marginBottom: 30, elevation: 8 },
  mainBtnIcon: { width: 55, height: 55, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.2)', justifyContent: 'center', alignItems: 'center' },
  mainBtnTitle: { fontSize: 18, fontWeight: 'bold', color: '#fff' },
  mainBtnDesc: { fontSize: 12, color: 'rgba(255,255,255,0.9)' },

  section: { fontSize: 12, fontWeight: 'bold', color: '#AAA', letterSpacing: 1.5, marginBottom: 15, marginLeft: 5 },
  grid: { gap: 12 },
  actionCard: { flexDirection: 'row', alignItems: 'center', gap: 15, backgroundColor: '#fff', borderRadius: 25, padding: 18, elevation: 2 },
  actionIcon: { width: 45, height: 45, borderRadius: 15, justifyContent: 'center', alignItems: 'center' },
  actionLabel: { flex: 1, fontSize: 15, fontWeight: '600', color: '#333' },
});