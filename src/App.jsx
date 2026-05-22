import React, { useState, useEffect } from 'react';
import { initializeApp, getApps, getApp } from 'firebase/app';
import { 
  getFirestore, collection, onSnapshot, 
  updateDoc, doc, setDoc, increment, deleteDoc
} from 'firebase/firestore';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, Legend, ResponsiveContainer, LineChart, Line 
} from 'recharts';
import { 
  LayoutDashboard, Settings, Wrench, CalendarCheck, Factory, 
  AlertTriangle, CheckCircle, Clock, Activity, BarChart2,
  Trash2, Hash, Truck, ShieldAlert, Hammer, BellRing, Plus, RefreshCw, Sliders, Layers
} from 'lucide-react';

const firebaseConfig = {
  apiKey: "AIzaSyBqb4NNS-AWzbJI5XDuIb4EirGxAe1KF9A", 
  authDomain: "stamping-mes.firebaseapp.com",
  projectId: "stamping-mes",
  storageBucket: "stamping-mes.firebasestorage.app",
  messagingSenderId: "69038023268",
  appId: "1:69038023268:web:18386c4d57af2f41a7b571"
};

const isFirebaseConfigured = firebaseConfig && 
                             firebaseConfig.apiKey && 
                             firebaseConfig.apiKey !== "TU_API_KEY" && 
                             firebaseConfig.apiKey.trim() !== "";

let db = null;
let firebaseInitError = null;

if (isFirebaseConfigured) {
  try {
    const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
    db = getFirestore(app);
    console.log("Firebase inicializado con éxito.");
  } catch (error) {
    firebaseInitError = error.message;
    console.error("Error al inicializar Firebase:", error);
  }
}

const INITIAL_PRESSES = [
  { id: 'P01', name: 'Prensa 1', ton: 10, status: 'running', partNumber: 'CAP-001', dieId: 'TR-P-01', target: 50000, actual: 42500, speed: 120, oee: 85, material: 'Latón', materialLot: 'LT-8823A', scrap: 145, activeCall: null },
  { id: 'P02', name: 'Prensa 2', ton: 45, status: 'setup', partNumber: 'NAV-023', dieId: 'TR-U-15', target: 15000, actual: 0, speed: 60, oee: 0, material: 'Cobre', materialLot: 'CU-1099B', scrap: 12, activeCall: 'Tool Room' },
  { id: 'P03', name: 'Prensa 3', ton: 60, status: 'down', partNumber: 'TER-089', dieId: 'TR-P-08', target: 100000, actual: 25000, speed: 200, oee: 45, material: 'Plata', materialLot: 'AG-5501X', scrap: 890, activeCall: 'Mantenimiento' },
  { id: 'P04', name: 'Prensa 4', ton: 150, status: 'running', partNumber: 'DISC-05', dieId: 'TR-E-02', target: 30000, actual: 12000, speed: 45, oee: 92, material: 'Bronce', materialLot: 'BR-2210C', scrap: 45, activeCall: null },
  { id: 'P05', name: 'Prensa 5', ton: 20, status: 'idle', partNumber: '-', dieId: '-', target: 0, actual: 0, speed: 0, oee: 0, material: '-', materialLot: '-', scrap: 0, activeCall: null },
  { id: 'P06', name: 'Prensa 6', ton: 80, status: 'running', partNumber: 'MEL-11', dieId: 'TR-U-04', target: 20000, actual: 19800, speed: 80, oee: 95, material: 'Cartón/Melamina', materialLot: 'ML-9002Y', scrap: 210, activeCall: null },
];

const INITIAL_DIES = [
  { id: 'TR-P-01', type: 'Progresivo', parts: ['CAP-001', 'CAP-002'], strokes: 850000, limit: 1000000, status: 'ok' },
  { id: 'TR-U-15', type: 'Un paso', parts: ['NAV-023'], strokes: 480000, limit: 500000, status: 'warning' },
  { id: 'TR-P-08', type: 'Progresivo', parts: ['TER-089'], strokes: 1020000, limit: 1000000, status: 'critical' },
  { id: 'TR-E-02', type: 'Embutido', parts: ['DISC-05'], strokes: 150000, limit: 300000, status: 'ok' },
  { id: 'TR-U-04', type: 'Un paso', parts: ['MEL-11', 'MEL-12'], strokes: 50000, limit: 150000, status: 'ok' },
];

const PRODUCTION_DATA = [
  { time: '06:00', P01: 5000, P04: 1500, P06: 2500 },
  { time: '08:00', P01: 15000, P04: 4500, P06: 7500 },
  { time: '10:00', P01: 25000, P04: 7500, P06: 12500 },
  { time: '12:00', P01: 35000, P04: 10500, P06: 17500 },
  { time: '14:00', P01: 42500, P04: 12000, P06: 19800 },
];

const DOWNTIME_CATEGORIES = ['Mantenimiento', 'Tool Room', 'Materiales', 'Calidad', 'Setup'];
const COMMON_REASONS = {
  'Mantenimiento': ['Falla eléctrica de prensa', 'Falla hidráulica', 'Falta de aire neumático', 'Ajuste de lubricación'],
  'Tool Room': ['Afilado de punzones', 'Troquel trancado', 'Alineación de matriz', 'Fractura de elemento progresivo'],
  'Materiales': ['Espera de rollo de cobre', 'Lámina de latón defectuosa', 'Espera de montacargas', 'Bobina terminada'],
  'Calidad': ['Liberación de primer golpe', 'Dimensión fuera de tolerancia', 'Revisión de rebaba', 'Auditoría de lote'],
  'Setup': ['Cambio de herramental progresivo', 'Ajuste de altura de prensa', 'Prueba de troquel de un paso'],
};

const INITIAL_DOWNTIME_LOGS = [
  { id: 'DL-01', pressId: 'P03', pressName: 'Prensa 3', date: '2026-05-21', startTime: '07:15', endTime: null, duration: null, reason: 'Alineación de troquel progresivo', category: 'Tool Room', status: 'active' },
  { id: 'DL-02', pressId: 'P02', pressName: 'Prensa 2', date: '2026-05-21', startTime: '06:30', endTime: '08:00', duration: 90, reason: 'Cambio de herramental (Setup)', category: 'Setup', status: 'completed' },
  { id: 'DL-03', pressId: 'P04', pressName: 'Prensa 4', date: '2026-05-20', startTime: '14:20', endTime: '14:55', duration: 35, reason: 'Ajuste de alimentador de cobre', category: 'Mantenimiento', status: 'completed' },
  { id: 'DL-04', pressId: 'P01', pressName: 'Prensa 1', date: '2026-05-20', startTime: '10:05', endTime: '10:25', duration: 20, reason: 'Falta de rollo de latón (LT-8823A)', category: 'Materiales', status: 'completed' },
  { id: 'DL-05', pressId: 'P03', pressName: 'Prensa 3', date: '2026-05-20', startTime: '11:00', endTime: '12:15', duration: 75, reason: 'Fractura de punzón (Elemento Fusible)', category: 'Tool Room', status: 'completed' }
];

const StatCard = ({ title, value, icon: Icon, colorClass, subtitle }) => (
  <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 flex items-center space-x-4">
    <div className={`p-4 rounded-lg ${colorClass}`}>
      <Icon className="w-8 h-8 text-white" />
    </div>
    <div>
      <p className="text-sm font-medium text-slate-500">{title}</p>
      <h3 className="text-2xl font-bold text-slate-800">{value}</h3>
      {subtitle && <p className="text-xs text-slate-400 mt-1">{subtitle}</p>}
    </div>
  </div>
);

const ProgressBar = ({ current, max, colorClass }) => {
  const percentage = Math.min(100, Math.max(0, (current / max) * 100));
  return (
    <div className="w-full bg-slate-200 rounded-full h-2.5">
      <div className={`h-2.5 rounded-full ${colorClass}`} style={{ width: `${percentage}%` }}></div>
    </div>
  );
};

export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [presses, setPresses] = useState([]);
  const [dies, setDies] = useState([]);
  const [downtimeLogs, setDowntimeLogs] = useState([]);
  const [activeStopModal, setActiveStopModal] = useState(null);
  const [loading, setLoading] = useState(true);
  
  // Bitácora de autodiagnóstico
  const [diagLogs, setDiagLogs] = useState([]);
  const [testStatus, setTestStatus] = useState('idle');

  // Estados para formularios de agregar catálogos
  const [newPress, setNewPress] = useState({ id: '', name: '', ton: '', dieId: '', partNumber: '', target: '', speed: '', material: 'Cobre', materialLot: '' });
  const [newDie, setNewDie] = useState({ id: '', type: 'Progresivo', parts: '', limit: '' });

  const addDiagLog = (msg, type = 'info') => {
    const timestamp = new Date().toLocaleTimeString();
    setDiagLogs(prev => [`[${timestamp}] ${type === 'error' ? '❌' : type === 'success' ? '✔️' : 'ℹ️'} ${msg}`, ...prev]);
  };

  useEffect(() => {
    addDiagLog("Iniciando autodiagnóstico del sistema de datos...");
    addDiagLog(`¿Configuración de Firebase detectada?: ${isFirebaseConfigured ? 'SÍ' : 'NO'}`);
    if (firebaseInitError) {
      addDiagLog(`Error inicial de Firebase: ${firebaseInitError}`, 'error');
    }

    if (!db) {
      addDiagLog("Corriendo en modo simulado local.", 'info');
      setPresses(INITIAL_PRESSES);
      setDies(INITIAL_DIES);
      setDowntimeLogs(INITIAL_DOWNTIME_LOGS);
      setLoading(false);
      return;
    }

    addDiagLog("Iniciando conexión con colecciones remotas...", 'info');
    setLoading(true);

    // Sincronización de Prensas
    const unsubPresses = onSnapshot(collection(db, "prensas"), async (snapshot) => {
      if (snapshot.empty) {
        addDiagLog("Colección 'prensas' vacía. Poblado inicial automático...", 'info');
        try {
          for (const press of INITIAL_PRESSES) {
            await setDoc(doc(db, "prensas", press.id), press);
          }
          addDiagLog("Poblado de prensas completado.", 'success');
        } catch (err) {
          addDiagLog(`Error poblando prensas: ${err.message}`, 'error');
        }
      } else {
        const list = [];
        snapshot.forEach(doc => list.push(doc.data()));
        list.sort((a, b) => a.id.localeCompare(b.id));
        setPresses(list);
      }
    }, (err) => {
      addDiagLog(`Fallo al escuchar prensas: ${err.message}`, 'error');
    });

    // Sincronización de Troqueles
    const unsubDies = onSnapshot(collection(db, "troqueles"), async (snapshot) => {
      if (snapshot.empty) {
        addDiagLog("Colección 'troqueles' vacía. Poblado inicial automático...", 'info');
        try {
          for (const die of INITIAL_DIES) {
            await setDoc(doc(db, "troqueles", die.id), die);
          }
          addDiagLog("Poblado de troqueles completado.", 'success');
        } catch (err) {
          addDiagLog(`Error poblando troqueles: ${err.message}`, 'error');
        }
      } else {
        const list = [];
        snapshot.forEach(doc => list.push(doc.data()));
        list.sort((a, b) => a.id.localeCompare(b.id));
        setDies(list);
      }
    }, (err) => {
      addDiagLog(`Fallo al escuchar troqueles: ${err.message}`, 'error');
    });

    // Sincronización de Logs de paros
    const unsubLogs = onSnapshot(collection(db, "downtime_logs"), async (snapshot) => {
      if (snapshot.empty) {
        addDiagLog("Colección 'downtime_logs' vacía. Creando historial por defecto...", 'info');
        try {
          for (const log of INITIAL_DOWNTIME_LOGS) {
            await setDoc(doc(db, "downtime_logs", log.id), log);
          }
          addDiagLog("Poblado de bitácora completado.", 'success');
        } catch (err) {
          addDiagLog(`Error poblando bitácora: ${err.message}`, 'error');
        }
      } else {
        const list = [];
        snapshot.forEach(doc => list.push(doc.data()));
        list.sort((a, b) => b.id.localeCompare(a.id));
        setDowntimeLogs(list);
      }
      setLoading(false);
    }, (err) => {
      addDiagLog(`Fallo al escuchar bitácora: ${err.message}`, 'error');
      setLoading(false);
    });

    return () => {
      if (unsubPresses) unsubPresses();
      if (unsubDies) unsubDies();
      if (unsubLogs) unsubLogs();
    };
  }, []);

  useEffect(() => {
    if (db) return;

    const timer = setInterval(() => {
      setPresses(currentPresses => 
        currentPresses.map(press => {
          if (press.status === 'running' && press.actual < press.target) {
            const incrementAmount = Math.ceil((press.speed / 60) * 3); 
            return { ...press, actual: Math.min(press.target, press.actual + incrementAmount) };
          }
          return press;
        })
      );
    }, 3000); 

    return () => clearInterval(timer);
  }, [presses]);

  const getCurrentTimeStr = () => {
    const now = new Date();
    const hrs = String(now.getHours()).padStart(2, '0');
    const mins = String(now.getMinutes()).padStart(2, '0');
    return `${hrs}:${mins}`;
  };

  const handleAddScrap = async (id, amount) => {
    addDiagLog(`Aumentando scrap para ${id}...`);
    if (db) {
      try {
        const pressRef = doc(db, "prensas", id);
        await updateDoc(pressRef, { scrap: increment(amount) });
        addDiagLog(`Scrap actualizado en Firestore exitosamente para ${id}.`, 'success');
      } catch (err) {
        addDiagLog(`Error al subir scrap en DB: ${err.message}`, 'error');
      }
    } else {
      setPresses(presses.map(p => p.id === id ? { ...p, scrap: p.scrap + amount } : p));
    }
  };

  const handleAddProduction = async (id, amount) => {
    const press = presses.find(p => p.id === id);
    if (!press) return;
    const nextVal = Math.min(press.target, press.actual + amount);
    
    // Si tenemos base de datos, además sumamos golpes correspondientes al troquel activo
    if (db) {
      try {
        const pressRef = doc(db, "prensas", id);
        await updateDoc(pressRef, { actual: nextVal });
        
        // Sumar golpes al troquel correspondiente
        if (press.dieId && press.dieId !== '-') {
          const dieRef = doc(db, "troqueles", press.dieId);
          await updateDoc(dieRef, { strokes: increment(amount) });
        }
        addDiagLog(`Producción y golpes de troquel actualizados en DB.`, 'success');
      } catch (err) {
        addDiagLog(`Error de escritura en producción: ${err.message}`, 'error');
      }
    } else {
      setPresses(presses.map(p => p.id === id ? { ...p, actual: nextVal } : p));
      if (press.dieId && press.dieId !== '-') {
        setDies(dies.map(d => d.id === press.dieId ? { ...d, strokes: d.strokes + amount } : d));
      }
    }
  };

  const handleCallDepartment = async (id, dept) => {
    const press = presses.find(p => p.id === id);
    if (!press) return;
    const nextCall = press.activeCall === dept ? null : dept;
    addDiagLog(`Modificando llamada Andon (${dept}) para prensa ${id}...`);
    if (db) {
      try {
        const pressRef = doc(db, "prensas", id);
        await updateDoc(pressRef, { activeCall: nextCall });
        addDiagLog(`Llamada Andon sincronizada con éxito.`, 'success');
      } catch (err) {
        addDiagLog(`Error al disparar alarma Andon en DB: ${err.message}`, 'error');
      }
    } else {
      setPresses(presses.map(p => p.id === id ? { ...p, activeCall: nextCall } : p));
    }
  };

  const startSetupLog = async (pressId) => {
    const press = presses.find(p => p.id === pressId);
    const newLog = {
      id: `DL-${Date.now()}`,
      pressId,
      pressName: press.name,
      date: new Date().toISOString().split('T')[0],
      startTime: getCurrentTimeStr(),
      endTime: null,
      duration: null,
      reason: 'Setup y puesta a punto de troquel',
      category: 'Setup',
      status: 'active'
    };

    if (db) {
      try {
        await setDoc(doc(db, "downtime_logs", newLog.id), newLog);
      } catch (err) {
        addDiagLog(`Error guardando Setup en DB: ${err.message}`, 'error');
      }
    } else {
      setDowntimeLogs([newLog, ...downtimeLogs]);
    }
  };

  const completeActiveLog = async (pressId) => {
    const nowStr = getCurrentTimeStr();
    const activeLog = downtimeLogs.find(log => log.pressId === pressId && log.status === 'active');
    if (!activeLog) return;

    const [sh, sm] = activeLog.startTime.split(':').map(Number);
    const [eh, em] = nowStr.split(':').map(Number);
    let diffMins = (eh * 60 + em) - (sh * 60 + sm);
    if (diffMins <= 0) diffMins = 12;

    if (db) {
      try {
        const logRef = doc(db, "downtime_logs", activeLog.id);
        await updateDoc(logRef, {
          endTime: nowStr,
          duration: diffMins,
          status: 'completed'
        });
      } catch (err) {
        addDiagLog(`Error cerrando paro en DB: ${err.message}`, 'error');
      }
    } else {
      setDowntimeLogs(logs => logs.map(log => {
        if (log.id === activeLog.id) {
          return { ...log, endTime: nowStr, duration: diffMins, status: 'completed' };
        }
        return log;
      }));
    }
  };

  const handleStatusChange = async (pressId, newStatus) => {
    const press = presses.find(p => p.id === pressId);
    if (!press) return;

    if (newStatus === 'down') {
      setActiveStopModal({ pressId, previousStatus: press.status });
    } else {
      if (press.status === 'down' || press.status === 'setup') {
        await completeActiveLog(pressId);
      }
      if (newStatus === 'setup') {
        await startSetupLog(pressId);
      }
      
      if (db) {
        try {
          const pressRef = doc(db, "prensas", pressId);
          await updateDoc(pressRef, { status: newStatus });
        } catch (err) {
          addDiagLog(`Error al guardar estado de prensa: ${err.message}`, 'error');
        }
      } else {
        setPresses(presses.map(p => p.id === pressId ? { ...p, status: newStatus } : p));
      }
    }
  };

  const handleConfirmStop = async (reason, category, customReason) => {
    if (!activeStopModal) return;
    const { pressId } = activeStopModal;
    const press = presses.find(p => p.id === pressId);
    if (!press) return;
    
    const finalReason = reason === 'Otro' ? customReason : reason;
    const newLog = {
      id: `DL-${Date.now()}`,
      pressId,
      pressName: press.name,
      date: new Date().toISOString().split('T')[0],
      startTime: getCurrentTimeStr(),
      endTime: null,
      duration: null,
      reason: finalReason || 'Paro no especificado',
      category: category || 'Mantenimiento',
      status: 'active'
    };

    if (db) {
      try {
        await setDoc(doc(db, "downtime_logs", newLog.id), newLog);
        const pressRef = doc(db, "prensas", pressId);
        await updateDoc(pressRef, { status: 'down' });
      } catch (err) {
        addDiagLog(`Error al subir registro de paro: ${err.message}`, 'error');
      }
    } else {
      setDowntimeLogs([newLog, ...downtimeLogs]);
      setPresses(presses.map(p => p.id === pressId ? { ...p, status: 'down' } : p));
    }
    setActiveStopModal(null);
  };

  const handleCreatePress = async (e) => {
    e.preventDefault();
    if (!newPress.id || !newPress.name) {
      alert("ID y Nombre de Prensa son requeridos");
      return;
    }
    
    const pressData = {
      id: newPress.id.toUpperCase(),
      name: newPress.name,
      ton: Number(newPress.ton) || 10,
      status: 'idle',
      partNumber: newPress.partNumber || '-',
      dieId: newPress.dieId || '-',
      target: Number(newPress.target) || 0,
      actual: 0,
      speed: Number(newPress.speed) || 0,
      oee: 0,
      material: newPress.material,
      materialLot: newPress.materialLot || '-',
      scrap: 0,
      activeCall: null
    };

    addDiagLog(`Registrando nueva prensa ${pressData.id} en catálogos...`);
    if (db) {
      try {
        await setDoc(doc(db, "prensas", pressData.id), pressData);
        addDiagLog("Prensa guardada exitosamente en Firebase.", 'success');
      } catch (err) {
        addDiagLog(`Error guardando prensa: ${err.message}`, 'error');
      }
    } else {
      setPresses([...presses, pressData]);
    }

    setNewPress({ id: '', name: '', ton: '', dieId: '', partNumber: '', target: '', speed: '', material: 'Cobre', materialLot: '' });
  };

  const handleDeletePress = async (pressId) => {
    if (!window.confirm(`¿Estás seguro de que deseas eliminar la Prensa ${pressId}?`)) return;
    addDiagLog(`Eliminando prensa ${pressId}...`);
    if (db) {
      try {
        await deleteDoc(doc(db, "prensas", pressId));
        addDiagLog("Prensa eliminada de Firebase.", 'success');
      } catch (err) {
        addDiagLog(`Error eliminando prensa: ${err.message}`, 'error');
      }
    } else {
      setPresses(presses.filter(p => p.id !== pressId));
    }
  };

  const handleCreateDie = async (e) => {
    e.preventDefault();
    if (!newDie.id) {
      alert("ID de Troquel es requerido");
      return;
    }

    const partsArray = newDie.parts ? newDie.parts.split(',').map(p => p.trim()) : [];
    const dieData = {
      id: newDie.id.toUpperCase(),
      type: newDie.type,
      parts: partsArray,
      strokes: 0,
      limit: Number(newDie.limit) || 1000000,
      status: 'ok'
    };

    addDiagLog(`Registrando nuevo troquel ${dieData.id} en catálogo...`);
    if (db) {
      try {
        await setDoc(doc(db, "troqueles", dieData.id), dieData);
        addDiagLog("Troquel guardado en Firebase.", 'success');
      } catch (err) {
        addDiagLog(`Error guardando troquel: ${err.message}`, 'error');
      }
    } else {
      setDies([...dies, dieData]);
    }

    setNewDie({ id: '', type: 'Progresivo', parts: '', limit: '' });
  };

  const handleDeleteDie = async (dieId) => {
    if (!window.confirm(`¿Estás seguro de que deseas eliminar el Troquel ${dieId}?`)) return;
    addDiagLog(`Eliminando troquel ${dieId}...`);
    if (db) {
      try {
        await deleteDoc(doc(db, "troqueles", dieId));
        addDiagLog("Troquel eliminado de Firebase.", 'success');
      } catch (err) {
        addDiagLog(`Error eliminando troquel: ${err.message}`, 'error');
      }
    } else {
      setDies(dies.filter(d => d.id !== dieId));
    }
  };

  const runManualWriteTest = async () => {
    if (!db) {
      addDiagLog("No se puede probar: Firebase no está configurado arriba.", 'error');
      setTestStatus('error');
      return;
    }

    addDiagLog("⚡ Iniciando prueba de escritura manual...", 'info');
    setTestStatus('loading');
    try {
      const testRef = doc(db, "diagnostico_prueba", `test-${Date.now()}`);
      await setDoc(testRef, {
        timestamp: new Date().toISOString(),
        author: 'Supervisor StampingMES',
        message: 'Prueba de escritura confirmada con éxito.'
      });
      addDiagLog("✔️ PRUEBA EXITOSA: Escritura confirmada en 'diagnostico_prueba'.", 'success');
      setTestStatus('success');
    } catch (err) {
      addDiagLog(`❌ FALLA DE ESCRITURA: ${err.message}`, 'error');
      setTestStatus('error');
    }
  };

  const handleAdminDowntimeSubmit = async (e) => {
    e.preventDefault();
    const formData = new FormData(e.target);
    const pressId = formData.get('pressId');
    const newLog = {
      id: `DL-${Date.now()}`,
      pressId: pressId,
      pressName: presses.find(p => p.id === pressId)?.name || 'Prensa',
      date: new Date().toISOString().split('T')[0],
      startTime: formData.get('startTime'),
      endTime: formData.get('endTime'),
      duration: Number(formData.get('duration')),
      reason: formData.get('reason'),
      category: formData.get('category'),
      status: 'completed'
    };

    if (db) {
      try {
        await setDoc(doc(db, "downtime_logs", newLog.id), newLog);
      } catch (err) {
        addDiagLog(`Error de guardado del log manual: ${err.message}`, 'error');
      }
    } else {
      setDowntimeLogs([newLog, ...downtimeLogs]);
    }
    e.target.reset();
  };

  const renderDashboard = () => {
    const activePresses = presses.filter(p => p.status === 'running').length;
    const avgOEE = Math.round(presses.filter(p => p.status === 'running').reduce((acc, curr) => acc + curr.oee, 0) / activePresses) || 0;
    const totalProduced = presses.reduce((acc, curr) => acc + curr.actual, 0);
    const totalScrap = presses.reduce((acc, curr) => acc + curr.scrap, 0);
    const activeParos = downtimeLogs.filter(log => log.status === 'active');

    return (
      <div className="space-y-6">
        {activeParos.length > 0 && (
          <div className="bg-red-50 border-l-4 border-red-500 p-4 rounded-r-xl shadow-sm mb-4 animate-pulse">
            <h4 className="text-red-800 font-bold flex items-center text-sm mb-2">
              <AlertTriangle className="w-5 h-5 mr-2 text-red-600" /> ALERTA: {activeParos.length} PRENSA(S) DETENIDA(S) EN EL TURNO
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {activeParos.map(paro => (
                <div key={paro.id} className="bg-white p-3 rounded border border-red-200 flex justify-between items-center text-xs shadow-sm">
                  <div>
                    <span className="font-bold text-slate-800">{paro.pressName}</span>
                    <span className="mx-2 text-slate-400">|</span>
                    <span className="text-red-700 font-semibold">{paro.reason}</span>
                  </div>
                  <span className="bg-red-100 text-red-800 px-2 py-0.5 rounded font-mono font-bold">Inició {paro.startTime}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <StatCard 
            title="Prensas Activas" value={`${activePresses} / ${presses.length}`} 
            icon={Factory} colorClass="bg-blue-600" subtitle="En producción"
          />
          <StatCard 
            title="OEE Promedio" value={`${avgOEE}%`} 
            icon={Activity} colorClass="bg-green-500" subtitle="General de planta"
          />
          <StatCard 
            title="Piezas Buenas" value={(totalProduced).toLocaleString()} 
            icon={BarChart2} colorClass="bg-purple-600" subtitle="Producción turno actual"
          />
          <StatCard 
            title="Scrap Total" value={(totalScrap).toLocaleString()} 
            icon={Trash2} colorClass="bg-red-500" subtitle="Piezas rechazadas hoy"
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
            <h3 className="text-lg font-bold text-slate-800 mb-4">Tendencia de Producción (Turno 1)</h3>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={PRODUCTION_DATA}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis dataKey="time" stroke="#64748b" />
                  <YAxis stroke="#64748b" />
                  <RechartsTooltip />
                  <Legend />
                  <Line type="monotone" dataKey="P01" name="Prensa 1" stroke="#3b82f6" strokeWidth={3} />
                  <Line type="monotone" dataKey="P04" name="Prensa 4" stroke="#10b981" strokeWidth={3} />
                  <Line type="monotone" dataKey="P06" name="Prensa 6" stroke="#8b5cf6" strokeWidth={3} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
            <h3 className="text-lg font-bold text-slate-800 mb-4">OEE por Prensa</h3>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={presses.filter(p => p.status !== 'idle')}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis dataKey="name" stroke="#64748b" />
                  <YAxis domain={[0, 100]} stroke="#64748b" />
                  <RechartsTooltip cursor={{fill: 'transparent'}}/>
                  <Bar dataKey="oee" name="OEE %" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
    );
  };

  const renderProduction = () => {
    const getStatusColor = (status) => {
      switch(status) {
        case 'running': return 'bg-green-100 text-green-700 border-green-300';
        case 'setup': return 'bg-amber-100 text-amber-700 border-amber-300';
        case 'down': return 'bg-red-100 text-red-700 border-red-300';
        default: return 'bg-slate-100 text-slate-700 border-slate-300';
      }
    };

    return (
      <div className="space-y-6">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-2xl font-bold text-slate-800">Control de Piso (Monitoreo)</h2>
          <div className="flex space-x-2 text-sm">
            <span className="flex items-center"><span className="w-3 h-3 rounded-full bg-green-500 mr-1"></span> Operando</span>
            <span className="flex items-center"><span className="w-3 h-3 rounded-full bg-amber-500 mr-1"></span> Ajuste</span>
            <span className="flex items-center"><span className="w-3 h-3 rounded-full bg-red-500 mr-1"></span> Falla / Paro</span>
          </div>
        </div>

        {presses.length === 0 ? (
          <div className="bg-white rounded-xl p-10 text-center border border-slate-200">
            <Sliders className="w-16 h-16 text-slate-300 mx-auto mb-4" />
            <h3 className="text-lg font-bold text-slate-700">No hay prensas configuradas</h3>
            <p className="text-sm text-slate-500 mt-1">Ve al módulo de Catálogos (icono de engrane) para registrar tus prensas reales.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {presses.map(press => (
              <div key={press.id} className={`rounded-xl border-2 p-5 shadow-sm transition-all bg-white ${getStatusColor(press.status).split(' ')[2]}`}>
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <h3 className="text-xl font-bold text-slate-800">{press.name}</h3>
                    <p className="text-sm font-medium text-slate-500">{press.ton} Toneladas</p>
                  </div>
                  <div className="flex flex-col items-end space-y-2">
                    <select 
                      value={press.status}
                      onChange={(e) => handleStatusChange(press.id, e.target.value)}
                      className={`px-3 py-1 rounded-full text-xs font-bold border ${getStatusColor(press.status)} cursor-pointer outline-none focus:ring-2 focus:ring-blue-400`}
                    >
                      <option value="running">En Operación</option>
                      <option value="setup">Ajuste / Setup</option>
                      <option value="down">Paro de Máquina</option>
                      <option value="idle">Inactiva</option>
                    </select>
                    
                    {press.activeCall && (
                      <span className="animate-pulse px-3 py-1 rounded-full text-xs font-bold bg-purple-100 text-purple-700 border border-purple-300 flex items-center shadow-sm">
                        <BellRing className="w-3 h-3 mr-1" /> Esperando {press.activeCall}
                      </span>
                    )}
                  </div>
                </div>

                <div className="space-y-3 mb-6">
                  <div className="grid grid-cols-2 lg:grid-cols-3 gap-2 text-sm">
                    <div className="bg-slate-50 p-2 rounded border border-slate-100">
                      <span className="block text-slate-400 text-[11px] uppercase tracking-wider">No. Parte</span>
                      <span className="font-bold text-slate-800 truncate block" title={press.partNumber}>{press.partNumber}</span>
                    </div>
                    <div className="bg-slate-50 p-2 rounded border border-slate-100">
                      <span className="block text-slate-400 text-[11px] uppercase tracking-wider">Troquel</span>
                      <span className="font-bold text-slate-800 truncate block" title={press.dieId}>{press.dieId}</span>
                    </div>
                    <div className="bg-slate-50 p-2 rounded border border-slate-100">
                      <span className="block text-slate-400 text-[11px] uppercase tracking-wider">Material</span>
                      <span className="font-bold text-slate-800 truncate block" title={press.material}>{press.material}</span>
                    </div>
                    <div className="bg-slate-50 p-2 rounded border border-slate-100">
                      <span className="text-slate-400 text-[11px] uppercase tracking-wider flex items-center"><Hash className="w-3 h-3 mr-1"/> Lote</span>
                      <span className="font-bold text-slate-800 truncate block" title={press.materialLot}>{press.materialLot}</span>
                    </div>
                    <div className="bg-slate-50 p-2 rounded border border-slate-100">
                      <span className="block text-slate-400 text-[11px] uppercase tracking-wider">Golpes/Min</span>
                      <span className="font-semibold text-slate-800">{press.speed}</span>
                    </div>
                    <div className="bg-red-50 p-2 rounded border border-red-100 flex flex-col justify-between">
                      <span className="text-red-500 text-[11px] uppercase tracking-wider font-bold flex items-center"><Trash2 className="w-3 h-3 mr-1"/> Scrap</span>
                      <div className="flex justify-between items-center mt-1">
                        <span className="font-bold text-red-700">{press.scrap}</span>
                        {press.status !== 'idle' && (
                          <button onClick={() => handleAddScrap(press.id, 1)} className="bg-red-200 text-red-800 w-6 h-6 rounded flex items-center justify-center font-bold hover:bg-red-300 transition shadow-sm">+</button>
                        )}
                      </div>
                    </div>
                  </div>

                  {press.status !== 'idle' && (
                    <div className="mt-4">
                      <div className="flex justify-between text-sm mb-1">
                        <span className="font-medium text-slate-600 flex items-center">
                          Avance de Golpes 
                          <button 
                            onClick={() => handleAddProduction(press.id, 500)}
                            className="ml-2 bg-slate-200 text-slate-700 px-1.5 py-0.5 rounded text-[10px] font-bold hover:bg-slate-300 flex items-center shadow-sm"
                            title="Registrar +500 piezas producidas"
                          >
                            <Plus className="w-3 h-3 mr-0.5" /> 500
                          </button>
                        </span>
                        <span className="font-bold text-slate-800">{press.actual.toLocaleString()} / {press.target.toLocaleString()}</span>
                      </div>
                      <ProgressBar 
                        current={press.actual} 
                        max={press.target} 
                        colorClass={press.status === 'running' ? 'bg-blue-600' : 'bg-slate-400'} 
                      />
                    </div>
                  )}
                  
                  {press.status !== 'idle' && (
                    <div className="mt-4 pt-4 border-t border-slate-100">
                      <p className="text-xs font-bold text-slate-500 mb-2 uppercase tracking-wide flex items-center"><BellRing className="w-3 h-3 mr-1"/> Llamar Asistencia (Andon)</p>
                      <div className="grid grid-cols-4 gap-2">
                        <button 
                          onClick={() => handleCallDepartment(press.id, 'Materiales')} 
                          className={`flex flex-col items-center justify-center py-2 px-1 rounded-lg border transition-all ${press.activeCall === 'Materiales' ? 'bg-blue-100 border-blue-400 text-blue-700 shadow-inner' : 'bg-slate-50 border-slate-200 text-slate-500 hover:bg-blue-50 hover:text-blue-600 hover:border-blue-200'}`}
                          title="Llamar Montacargas / Almacén"
                        >
                          <Truck className="w-5 h-5 mb-1" /> <span className="text-[9px] font-bold uppercase">Material</span>
                        </button>
                        <button 
                          onClick={() => handleCallDepartment(press.id, 'Mantenimiento')} 
                          className={`flex flex-col items-center justify-center py-2 px-1 rounded-lg border transition-all ${press.activeCall === 'Mantenimiento' ? 'bg-amber-100 border-amber-400 text-amber-700 shadow-inner' : 'bg-slate-50 border-slate-200 text-slate-500 hover:bg-amber-50 hover:text-amber-600 hover:border-amber-200'}`}
                          title="Llamar Mantenimiento a Prensa"
                        >
                          <Wrench className="w-5 h-5 mb-1" /> <span className="text-[9px] font-bold uppercase">Manto.</span>
                        </button>
                        <button 
                          onClick={() => handleCallDepartment(press.id, 'Tool Room')} 
                          className={`flex flex-col items-center justify-center py-2 px-1 rounded-lg border transition-all ${press.activeCall === 'Tool Room' ? 'bg-purple-100 border-purple-400 text-purple-700 shadow-inner' : 'bg-slate-50 border-slate-200 text-slate-500 hover:bg-purple-50 hover:text-purple-600 hover:border-purple-200'}`}
                          title="Llamar Taller de Troqueles"
                        >
                          <Hammer className="w-5 h-5 mb-1" /> <span className="text-[9px] font-bold uppercase">Tool Rm</span>
                        </button>
                        <button 
                          onClick={() => handleCallDepartment(press.id, 'Calidad')} 
                          className={`flex flex-col items-center justify-center py-2 px-1 rounded-lg border transition-all ${press.activeCall === 'Calidad' ? 'bg-red-100 border-red-400 text-red-700 shadow-inner' : 'bg-slate-50 border-slate-200 text-slate-500 hover:bg-red-50 hover:text-red-600 hover:border-red-200'}`}
                          title="Llamar Inspector de Calidad"
                        >
                          <ShieldAlert className="w-5 h-5 mb-1" /> <span className="text-[9px] font-bold uppercase">Calidad</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  const renderMaintenance = () => {
    return (
      <div className="space-y-6">
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-6 border-b border-slate-200 flex justify-between items-center">
            <h2 className="text-xl font-bold text-slate-800">Programa de Mantenimiento de Troqueles</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 text-slate-500 text-sm border-b border-slate-200">
                  <th className="p-4 font-semibold">ID Troquel</th>
                  <th className="p-4 font-semibold">Tipo</th>
                  <th className="p-4 font-semibold">Números de Parte</th>
                  <th className="p-4 font-semibold">Golpes Actuales</th>
                  <th className="p-4 font-semibold">Límite Mantenimiento</th>
                  <th className="p-4 font-semibold">Estado de Desgaste</th>
                </tr>
              </thead>
              <tbody className="text-sm">
                {dies.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="p-10 text-center text-slate-500">
                      No hay troqueles en el catálogo. Regístralos en el panel de configuración (engrane).
                    </td>
                  </tr>
                ) : (
                  dies.map(die => {
                    const percent = (die.strokes / die.limit) * 100;
                    let statusBadge = <span className="px-2 py-1 bg-green-100 text-green-700 rounded-full text-xs font-bold flex items-center w-max"><CheckCircle className="w-3 h-3 mr-1"/> Óptimo</span>;
                    let progressColor = 'bg-green-500';
                    
                    if (percent >= 95) {
                      statusBadge = <span className="px-2 py-1 bg-red-100 text-red-700 rounded-full text-xs font-bold flex items-center w-max"><AlertTriangle className="w-3 h-3 mr-1"/> Crítico (Mantenimiento Urgente)</span>;
                      progressColor = 'bg-red-500';
                    } else if (percent >= 85) {
                      statusBadge = <span className="px-2 py-1 bg-amber-100 text-amber-700 rounded-full text-xs font-bold flex items-center w-max"><Clock className="w-3 h-3 mr-1"/> Próximo a Mantenimiento</span>;
                      progressColor = 'bg-amber-500';
                    }

                    return (
                      <tr key={die.id} className="border-b border-slate-100 hover:bg-slate-50 transition-colors">
                        <td className="p-4 font-bold text-slate-800">{die.id}</td>
                        <td className="p-4 text-slate-600">{die.type}</td>
                        <td className="p-4 text-slate-600">
                          {die.parts.map(p => <span key={p} className="inline-block bg-slate-200 rounded px-1.5 py-0.5 text-xs mr-1 text-slate-700 font-medium">{p}</span>)}
                        </td>
                        <td className="p-4 font-mono text-slate-700">{die.strokes.toLocaleString()}</td>
                        <td className="p-4 font-mono text-slate-500">{die.limit.toLocaleString()}</td>
                        <td className="p-4">
                          <div className="flex flex-col space-y-2">
                            <ProgressBar current={die.strokes} max={die.limit} colorClass={progressColor} />
                            {statusBadge}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  };

  const renderDowntime = () => {
    const activeParos = downtimeLogs.filter(log => log.status === 'active');
    const totalMinutes = downtimeLogs.reduce((acc, curr) => acc + (curr.duration || 0), 0);
    
    const categoryMinutes = downtimeLogs.reduce((acc, log) => {
      const mins = log.duration || 15; 
      acc[log.category] = (acc[log.category] || 0) + mins;
      return acc;
    }, {});

    const chartData = Object.keys(categoryMinutes).map(cat => ({
      name: cat,
      minutos: categoryMinutes[cat]
    }));

    return (
      <div className="space-y-6">
        {/* PANEL DE CONSOLA DE ENLACE */}
        <div className="bg-slate-900 text-slate-100 p-6 rounded-xl border border-slate-800 shadow-md">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center border-b border-slate-800 pb-4 mb-4">
            <div>
              <h3 className="text-lg font-bold text-white flex items-center">
                <Settings className="mr-2 text-blue-400" /> Diagnóstico de Conexión en Piso (Firebase)
              </h3>
              <p className="text-xs text-slate-400 mt-1">Verifica la sincronización en la nube entre computadoras</p>
            </div>
            <div className="flex items-center space-x-3 mt-3 sm:mt-0">
              <span className={`px-3 py-1 rounded-full text-xs font-bold ${
                db ? 'bg-green-500/20 text-green-400 border border-green-500/30' : 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
              }`}>
                {db ? '✔️ EN LÍNEA' : '💻 SIMULADO LOCAL'}
              </span>
              <button 
                onClick={runManualWriteTest}
                disabled={testStatus === 'loading'}
                className="bg-blue-600 hover:bg-blue-500 text-white font-bold py-1.5 px-3 rounded-lg text-xs transition flex items-center shadow"
              >
                <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${testStatus === 'loading' ? 'animate-spin' : ''}`} />
                Probar Escritura de Datos Manual
              </button>
            </div>
          </div>

          <p className="text-xs text-slate-400 mb-2 font-semibold uppercase tracking-wider">Historial de Comunicación:</p>
          <div className="bg-slate-950 p-4 rounded-lg font-mono text-xs overflow-y-auto h-32 border border-slate-855 space-y-2">
            {diagLogs.length === 0 ? (
              <span className="text-slate-500">Esperando eventos de comunicación...</span>
            ) : (
              diagLogs.map((log, index) => (
                <div key={index} className="leading-relaxed whitespace-pre-wrap">{log}</div>
              ))
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <StatCard 
            title="Paros Activos" value={`${activeParos.length}`} 
            icon={AlertTriangle} colorClass="bg-red-600" subtitle="Prensas detenidas en este momento"
          />
          <StatCard 
            title="Minutos de Paro Acumulados" value={`${totalMinutes} min`} 
            icon={Clock} colorClass="bg-amber-500" subtitle="Tiempo muerto acumulado hoy"
          />
          <StatCard 
            title="Área con Mayor Paro" value="Tool Room" 
            icon={Hammer} colorClass="bg-purple-600" subtitle="Afectando a troqueles"
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
            <h3 className="text-lg font-bold text-slate-800 mb-4">Minutos de Paro por Área Responsable (Pareto)</h3>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis dataKey="name" stroke="#64748b" />
                  <YAxis label={{ value: 'Minutos', angle: -90, position: 'insideLeft' }} stroke="#64748b" />
                  <RechartsTooltip cursor={{fill: 'transparent'}}/>
                  <Bar dataKey="minutos" name="Minutos" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
            <h3 className="text-lg font-bold text-slate-800 mb-4">Registrar Paro Administrativo (Histórico)</h3>
            <form onSubmit={handleAdminDowntimeSubmit} className="space-y-4 text-sm">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase">Prensa</label>
                  <select name="pressId" className="w-full mt-1 p-2 border border-slate-200 rounded-md bg-slate-50 font-medium">
                    {presses.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase">Área Responsable</label>
                  <select name="category" className="w-full mt-1 p-2 border border-slate-200 rounded-md bg-slate-50 font-medium">
                    {DOWNTIME_CATEGORIES.map(cat => <option key={cat} value={cat}>{cat}</option>)}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase">Hora Inicio</label>
                  <input required name="startTime" type="time" defaultValue="08:00" className="w-full mt-1 p-2 border border-slate-200 rounded-md bg-slate-50" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase">Hora Fin</label>
                  <input required name="endTime" type="time" defaultValue="08:45" className="w-full mt-1 p-2 border border-slate-200 rounded-md bg-slate-50" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase">Minutos</label>
                  <input required name="duration" type="number" defaultValue="45" className="w-full mt-1 p-2 border border-slate-200 rounded-md bg-slate-50" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase">Descripción o Motivo del Paro</label>
                <input required name="reason" placeholder="Ej. Afilado urgente de cuchillas de troquel..." type="text" className="w-full mt-1 p-2 border border-slate-200 rounded-md bg-slate-50" />
              </div>

              <button type="submit" className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-2.5 px-4 rounded-md transition shadow-md">
                Guardar Paro en Historial
              </button>
            </form>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-6 border-b border-slate-200">
            <h3 className="text-lg font-bold text-slate-800">Bitácora General de Paros de Prensa</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 text-slate-500 text-sm border-b border-slate-200">
                  <th className="p-4 font-semibold">Prensa</th>
                  <th className="p-4 font-semibold">Fecha</th>
                  <th className="p-4 font-semibold">Hora Inicio</th>
                  <th className="p-4 font-semibold">Hora Fin</th>
                  <th className="p-4 font-semibold">Duración</th>
                  <th className="p-4 font-semibold">Área Responsable</th>
                  <th className="p-4 font-semibold">Motivo Reportado</th>
                  <th className="p-4 font-semibold">Estado</th>
                </tr>
              </thead>
              <tbody className="text-sm">
                {downtimeLogs.map(log => (
                  <tr key={log.id} className="border-b border-slate-100 hover:bg-slate-50 transition-colors">
                    <td className="p-4 font-bold text-slate-800">{log.pressName}</td>
                    <td className="p-4 text-slate-600">{log.date}</td>
                    <td className="p-4 font-mono text-slate-700">{log.startTime}</td>
                    <td className="p-4 font-mono text-slate-700">{log.endTime || '--:--'}</td>
                    <td className="p-4 font-semibold text-slate-800">
                      {log.status === 'active' ? (
                        <span className="text-amber-600 animate-pulse font-bold">En curso...</span>
                      ) : (
                        `${log.duration} min`
                      )}
                    </td>
                    <td className="p-4">
                      <span className={`px-2 py-1 rounded-full text-xs font-bold ${
                        log.category === 'Tool Room' ? 'bg-purple-100 text-purple-700 border border-purple-200' :
                        log.category === 'Mantenimiento' ? 'bg-amber-100 text-amber-700 border border-amber-200' :
                        log.category === 'Materiales' ? 'bg-blue-100 text-blue-700 border border-blue-200' :
                        log.category === 'Calidad' ? 'bg-red-100 text-red-700 border border-red-200' :
                        'bg-slate-100 text-slate-700 border border-slate-200'
                      }`}>
                        {log.category}
                      </span>
                    </td>
                    <td className="p-4 text-slate-600 truncate max-w-xs" title={log.reason}>{log.reason}</td>
                    <td className="p-4 font-bold text-xs uppercase">
                      {log.status === 'active' ? (
                        <span className="flex items-center text-red-600 animate-pulse">
                          <span className="w-2.5 h-2.5 rounded-full bg-red-600 mr-2"></span> Detenido
                        </span>
                      ) : (
                        <span className="flex items-center text-green-600">
                          <span className="w-2.5 h-2.5 rounded-full bg-green-500 mr-2"></span> Solucionado
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  };

  const renderSettings = () => {
    return (
      <div className="space-y-8">
        <div className="bg-blue-50 border-l-4 border-blue-500 p-4 rounded-r-xl shadow-sm">
          <h4 className="text-blue-800 font-bold flex items-center text-sm mb-1">
            <Settings className="w-5 h-5 mr-2" /> PANEL DE ADMINISTRACIÓN - CATÁLOGOS DE PLANTA
          </h4>
          <p className="text-xs text-blue-700">
            Utiliza este módulo para dar de alta tus herramentales reales y tus prensas. Cualquier registro nuevo se sincronizará automáticamente en las computadoras de los operadores de piso y en las áreas correspondientes.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* REGISTRAR PRENSAS */}
          <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
            <h3 className="text-lg font-bold text-slate-800 mb-4 flex items-center">
              <Factory className="mr-2 text-blue-600" /> Registrar Nueva Prensa (10 a 150 Ton)
            </h3>
            <form onSubmit={handleCreatePress} className="space-y-4 text-sm">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase">ID de Prensa (Ej: P01)</label>
                  <input 
                    required 
                    type="text" 
                    value={newPress.id}
                    onChange={(e) => setNewPress({...newPress, id: e.target.value})}
                    placeholder="P07" 
                    className="w-full mt-1 p-2 border border-slate-200 rounded-md bg-slate-50 uppercase font-mono" 
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase">Nombre descriptivo</label>
                  <input 
                    required 
                    type="text" 
                    value={newPress.name}
                    onChange={(e) => setNewPress({...newPress, name: e.target.value})}
                    placeholder="Prensa 7" 
                    className="w-full mt-1 p-2 border border-slate-200 rounded-md bg-slate-50" 
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase">Toneladas</label>
                  <input 
                    type="number" 
                    value={newPress.ton}
                    onChange={(e) => setNewPress({...newPress, ton: e.target.value})}
                    placeholder="100" 
                    className="w-full mt-1 p-2 border border-slate-200 rounded-md bg-slate-50" 
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase">Velocidad (GPM)</label>
                  <input 
                    type="number" 
                    value={newPress.speed}
                    onChange={(e) => setNewPress({...newPress, speed: e.target.value})}
                    placeholder="90" 
                    className="w-full mt-1 p-2 border border-slate-200 rounded-md bg-slate-50" 
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase">Meta del Turno</label>
                  <input 
                    type="number" 
                    value={newPress.target}
                    onChange={(e) => setNewPress({...newPress, target: e.target.value})}
                    placeholder="50000" 
                    className="w-full mt-1 p-2 border border-slate-200 rounded-md bg-slate-50" 
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase">Troquel Montado</label>
                  <select 
                    value={newPress.dieId}
                    onChange={(e) => setNewPress({...newPress, dieId: e.target.value})}
                    className="w-full mt-1 p-2 border border-slate-200 rounded-md bg-slate-50 font-mono"
                  >
                    <option value="-">- Ninguno -</option>
                    {dies.map(d => <option key={d.id} value={d.id}>{d.id} ({d.type})</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase">No. Parte Activo</label>
                  <input 
                    type="text" 
                    value={newPress.partNumber}
                    onChange={(e) => setNewPress({...newPress, partNumber: e.target.value})}
                    placeholder="CAP-001 / NAV-023" 
                    className="w-full mt-1 p-2 border border-slate-200 rounded-md bg-slate-50" 
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase">Materia Prima</label>
                  <select 
                    value={newPress.material}
                    onChange={(e) => setNewPress({...newPress, material: e.target.value})}
                    className="w-full mt-1 p-2 border border-slate-200 rounded-md bg-slate-50"
                  >
                    <option value="Cobre">Cobre</option>
                    <option value="Bronce">Bronce</option>
                    <option value="Latón">Latón</option>
                    <option value="Plata">Plata</option>
                    <option value="Cartón/Melamina">Cartón/Melamina</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase">Lote de Materia Prima</label>
                  <input 
                    type="text" 
                    value={newPress.materialLot}
                    onChange={(e) => setNewPress({...newPress, materialLot: e.target.value})}
                    placeholder="CU-5509B" 
                    className="w-full mt-1 p-2 border border-slate-200 rounded-md bg-slate-50" 
                  />
                </div>
              </div>

              <button type="submit" className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-2.5 px-4 rounded-md transition shadow-md flex items-center justify-center">
                <Plus className="w-4 h-4 mr-2" /> Agregar Prensa al Catálogo
              </button>
            </form>
          </div>

          {/* REGISTRAR TROQUELES */}
          <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
            <h3 className="text-lg font-bold text-slate-800 mb-4 flex items-center">
              <Layers className="mr-2 text-blue-600" /> Registrar Nuevo Troquel en Planta
            </h3>
            <form onSubmit={handleCreateDie} className="space-y-4 text-sm">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase">ID del Troquel (Ej: TR-P-09)</label>
                  <input 
                    required 
                    type="text" 
                    value={newDie.id}
                    onChange={(e) => setNewDie({...newDie, id: e.target.value})}
                    placeholder="TR-P-09" 
                    className="w-full mt-1 p-2 border border-slate-200 rounded-md bg-slate-50 uppercase font-mono" 
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase">Tipo de Troquel</label>
                  <select 
                    value={newDie.type}
                    onChange={(e) => setNewDie({...newDie, type: e.target.value})}
                    className="w-full mt-1 p-2 border border-slate-200 rounded-md bg-slate-50"
                  >
                    <option value="Progresivo">Progresivo</option>
                    <option value="Un paso">Un paso</option>
                    <option value="Embutido">Embutido</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase">Límite de Golpes para Afilado / Mantenimiento</label>
                <input 
                  type="number" 
                  value={newDie.limit}
                  onChange={(e) => setNewDie({...newDie, limit: e.target.value})}
                  placeholder="1000000" 
                  className="w-full mt-1 p-2 border border-slate-200 rounded-md bg-slate-50 font-mono" 
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase">Números de Parte que Produce (Separados por Coma)</label>
                <input 
                  type="text" 
                  value={newDie.parts}
                  onChange={(e) => setNewDie({...newDie, parts: e.target.value})}
                  placeholder="CAP-001, CAP-002, NAV-102" 
                  className="w-full mt-1 p-2 border border-slate-200 rounded-md bg-slate-50" 
                />
                <span className="text-[10px] text-slate-400 mt-1 block">Ejemplo: casquillos, navajas, terminales, discos o componentes de melamina.</span>
              </div>

              <button type="submit" className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-2.5 px-4 rounded-md transition shadow-md flex items-center justify-center">
                <Plus className="w-4 h-4 mr-2" /> Agregar Troquel al Catálogo
              </button>
            </form>
          </div>
        </div>

        {/* LISTADOS Y ACCIONES DE BORRADO */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* LISTA PRENSAS */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-4 bg-slate-50 border-b border-slate-200">
              <h4 className="font-bold text-slate-800">Administrar Prensas Activas</h4>
            </div>
            <div className="divide-y divide-slate-100 max-h-96 overflow-y-auto">
              {presses.map(p => (
                <div key={p.id} className="p-4 flex justify-between items-center hover:bg-slate-50 transition-colors">
                  <div>
                    <span className="font-mono font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded text-xs mr-2">{p.id}</span>
                    <span className="font-semibold text-slate-800">{p.name}</span>
                    <span className="text-xs text-slate-400 ml-2">({p.ton}T)</span>
                    <p className="text-xs text-slate-500 mt-1">Activo: {p.partNumber} | Herramental: {p.dieId}</p>
                  </div>
                  <button 
                    onClick={() => handleDeletePress(p.id)}
                    className="p-2 text-red-500 hover:bg-red-50 rounded-full transition"
                    title="Eliminar Prensa"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* LISTA TROQUELES */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-4 bg-slate-50 border-b border-slate-200">
              <h4 className="font-bold text-slate-800">Administrar Troqueles Disponibles</h4>
            </div>
            <div className="divide-y divide-slate-100 max-h-96 overflow-y-auto">
              {dies.map(d => (
                <div key={d.id} className="p-4 flex justify-between items-center hover:bg-slate-50 transition-colors">
                  <div>
                    <span className="font-mono font-bold text-purple-600 bg-purple-50 px-2 py-0.5 rounded text-xs mr-2">{d.id}</span>
                    <span className="font-semibold text-slate-800">{d.type}</span>
                    <p className="text-xs text-slate-500 mt-1">Compatibilidad: {d.parts.join(', ')}</p>
                  </div>
                  <button 
                    onClick={() => handleDeleteDie(d.id)}
                    className="p-2 text-red-500 hover:bg-red-50 rounded-full transition"
                    title="Eliminar Troquel"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  };

  const renderStopModal = () => {
    if (!activeStopModal) return null;
    const { pressId } = activeStopModal;
    const press = presses.find(p => p.id === pressId);

    return (
      <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-xl shadow-xl max-w-md w-full overflow-hidden border border-slate-200 animate-in fade-in zoom-in duration-200">
          <div className="bg-red-600 text-white p-5 flex justify-between items-center">
            <h3 className="text-lg font-bold flex items-center">
              <AlertTriangle className="mr-2" /> Reportar Paro de Máquina
            </h3>
            <button 
              onClick={() => setActiveStopModal(null)} 
              className="text-white hover:text-slate-200 text-2xl font-bold"
            >
              &times;
            </button>
          </div>
          
          <form onSubmit={(e) => {
            e.preventDefault();
            const formData = new FormData(e.target);
            handleConfirmStop(
              formData.get('reason'),
              formData.get('category'),
              formData.get('customReason')
            );
          }} className="p-6 space-y-4 text-left">
            <p className="text-sm text-slate-600">
              Estás registrando un paro en la <strong>{press?.name}</strong>. Indica el departamento responsable y el motivo para medir la afectación de OEE en planta.
            </p>

            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Área o Departamento Responsable</label>
              <select 
                name="category" 
                required
                defaultValue="Mantenimiento"
                className="w-full p-2 border border-slate-200 rounded-lg bg-slate-50 text-sm focus:ring-2 focus:ring-red-500 outline-none font-medium text-slate-800"
              >
                {DOWNTIME_CATEGORIES.map(cat => <option key={cat} value={cat}>{cat}</option>)}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Motivo Frecuente</label>
              <select 
                name="reason" 
                required
                defaultValue={COMMON_REASONS['Mantenimiento'][0]}
                className="w-full p-2 border border-slate-200 rounded-lg bg-slate-50 text-sm focus:ring-2 focus:ring-red-500 outline-none text-slate-800"
              >
                {DOWNTIME_CATEGORIES.flatMap(cat => 
                  COMMON_REASONS[cat].map(reason => (
                    <option key={reason} value={reason}>{cat} - {reason}</option>
                  ))
                )}
                <option value="Otro">Otro Motivo (Especificar abajo)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Especificación o Detalle Adicional</label>
              <input 
                name="customReason" 
                placeholder="Ingresa detalles de la falla..." 
                type="text" 
                className="w-full p-2 border border-slate-200 rounded-lg bg-slate-50 text-sm focus:ring-2 focus:ring-red-500 outline-none text-slate-800" 
              />
            </div>

            <div className="flex space-x-3 pt-4 border-t border-slate-100">
              <button 
                type="button" 
                onClick={() => setActiveStopModal(null)} 
                className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold py-2.5 px-4 rounded-lg transition"
              >
                Cancelar
              </button>
              <button 
                type="submit" 
                className="flex-1 bg-red-600 hover:bg-red-700 text-white font-bold py-2.5 px-4 rounded-lg transition shadow-md flex items-center justify-center"
              >
                Registrar Paro
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center text-white p-6">
        <Factory className="w-16 h-16 text-blue-500 animate-bounce mb-4" />
        <h2 className="text-2xl font-bold">Stamping<span className="text-blue-500">MES</span></h2>
        <p className="text-sm text-slate-400 mt-2 animate-pulse">
          Conectando a base de datos en tiempo real...
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col md:flex-row font-sans">
      <nav className="bg-slate-900 text-slate-300 w-full md:w-64 flex-shrink-0 shadow-lg z-10">
        <div className="p-6 font-medium">
          <h1 className="text-2xl font-bold text-white flex items-center">
            <Factory className="mr-2" /> Stamping<span className="text-blue-500 font-bold">MES</span>
          </h1>
          <p className="text-xs text-slate-400 mt-2">Control de Producción & Troqueles</p>
          {db ? (
            <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold bg-green-100 text-green-800 mt-3">
              <span className="w-2 h-2 rounded-full bg-green-500 mr-1.5 animate-pulse"></span> Base de Datos Nube (Activa)
            </span>
          ) : (
            <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold bg-amber-100 text-amber-800 mt-3" title="Conecta Firebase en la cabecera del código para sincronizar en tiempo real">
              <span className="w-2 h-2 rounded-full bg-amber-500 mr-1.5 animate-pulse"></span> Modo Simulado Local
            </span>
          )}
        </div>
        <ul className="space-y-1 px-3 mt-4 font-semibold text-sm">
          <li>
            <button 
              onClick={() => setActiveTab('dashboard')}
              className={`w-full flex items-center space-x-3 px-4 py-3 rounded-lg transition ${activeTab === 'dashboard' ? 'bg-blue-600 text-white' : 'hover:bg-slate-800 hover:text-white'}`}
            >
              <LayoutDashboard size={20} /> <span>Dashboard General</span>
            </button>
          </li>
          <li>
            <button 
              onClick={() => setActiveTab('production')}
              className={`w-full flex items-center space-x-3 px-4 py-3 rounded-lg transition ${activeTab === 'production' ? 'bg-blue-600 text-white' : 'hover:bg-slate-800 hover:text-white'}`}
            >
              <Sliders size={20} /> <span>Prensas (Piso)</span>
            </button>
          </li>
          <li>
            <button 
              onClick={() => setActiveTab('downtime')}
              className={`w-full flex items-center space-x-3 px-4 py-3 rounded-lg transition ${activeTab === 'downtime' ? 'bg-blue-600 text-white' : 'hover:bg-slate-800 hover:text-white'}`}
            >
              <Clock size={20} /> <span>Registro de Paros & BD</span>
            </button>
          </li>
          <li>
            <button 
              onClick={() => setActiveTab('maintenance')}
              className={`w-full flex items-center space-x-3 px-4 py-3 rounded-lg transition ${activeTab === 'maintenance' ? 'bg-blue-600 text-white' : 'hover:bg-slate-800 hover:text-white'}`}
            >
              <Wrench size={20} /> <span>Mantenimiento Troqueles</span>
            </button>
          </li>
          <li>
            <button 
              onClick={() => setActiveTab('settings')}
              className={`w-full flex items-center space-x-3 px-4 py-3 rounded-lg transition ${activeTab === 'settings' ? 'bg-blue-600 text-white' : 'hover:bg-slate-800 hover:text-white'}`}
            >
              <Settings size={20} /> <span>Configuración y Catálogos</span>
            </button>
          </li>
          <li>
            <button 
              className="w-full flex items-center space-x-3 px-4 py-3 rounded-lg transition hover:bg-slate-800 hover:text-white opacity-50 cursor-not-allowed"
              title="Próximamente"
            >
              <CalendarCheck size={20} /> <span>Programa de Prod.</span>
            </button>
          </li>
        </ul>
      </nav>

      <main className="flex-1 p-6 md:p-8 overflow-y-auto font-sans">
        <header className="flex justify-between items-center mb-8 border-b border-slate-200 pb-4">
          <div className="text-left">
            <p className="text-sm font-semibold text-blue-600 uppercase tracking-wider">Planta Piedras Negras</p>
            <h1 className="text-3xl font-bold text-slate-800 mt-1 capitalize">
              {activeTab === 'dashboard' && 'Resumen de Operaciones'}
              {activeTab === 'production' && 'Control de Piso por Prensa'}
              {activeTab === 'maintenance' && 'Gestión de Herramentales'}
              {activeTab === 'downtime' && 'Análisis y Registro de Paros'}
              {activeTab === 'settings' && 'Gestión de Catálogos de Planta'}
            </h1>
          </div>
          <div className="flex items-center space-x-4">
            <div className="text-right hidden sm:block">
              <p className="text-sm font-bold text-slate-800">Admin Supervisor</p>
              <p className="text-xs text-slate-500">Turno 1</p>
            </div>
            <div className="w-10 h-10 bg-blue-600 rounded-full flex items-center justify-center text-white font-bold shadow-md">
              AS
            </div>
          </div>
        </header>

        {activeTab === 'dashboard' && renderDashboard()}
        {activeTab === 'production' && renderProduction()}
        {activeTab === 'maintenance' && renderMaintenance()}
        {activeTab === 'downtime' && renderDowntime()}
        {activeTab === 'settings' && renderSettings()}

        {renderStopModal()}
      </main>
    </div>
  );
}