import React, { useEffect, useMemo, useState } from "react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';

/**
 * Eternails CRM – Single-file React Webapp
 * --------------------------------------------------
 * - Mobile-first UI (Tailwind CSS)
 * - LocalStorage persistence (no backend required)
 * - Clients: create, edit, delete
 * - Visits per client: create, edit, delete
 * - Search & filters
 * - Dashboard KPIs & monthly income chart
 * - Simple settings: service catalog, currency
 *
 * Notes:
 * - This file is a self-contained demo. Data is stored in browser LocalStorage under KEY = 'eternails_crm_v1'.
 * - You can later swap storage to Firebase/Firestore by replacing load/save helpers.
 */

// -------------------- Utilities --------------------
const LS_KEY = 'eternails_crm_v1';

const uid = () => Math.random().toString(36).slice(2, 10);

const todayISO = () => new Date().toISOString().slice(0, 10);

const formatCurrency = (n, currency = 'EUR') => {
  const value = Number(n || 0);
  try {
    return new Intl.NumberFormat('es-ES', { style: 'currency', currency }).format(value);
  } catch {
    return `${value.toFixed(2)} ${currency}`;
  }
};

const monthKey = (dateStr) => {
  const d = new Date(dateStr);
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`; // YYYY-MM
};

// -------------------- Default Data --------------------
const defaultServices = [
  { id: 'svc-manicura', name: 'Manicura', price: 20 },
  { id: 'svc-pedicura', name: 'Pedicura', price: 25 },
  { id: 'svc-gel', name: 'Uñas gel', price: 35 },
  { id: 'svc-acrilicas', name: 'Acrílicas', price: 40 },
  { id: 'svc-semi', name: 'Semipermanente', price: 28 },
];

const defaultSettings = {
  currency: 'EUR',
  services: defaultServices,
  salonName: 'Eternails',
};

const defaultDB = {
  settings: defaultSettings,
  clients: [], // each: {id, name, phone, email, birthday, notes, createdAt, visits:[{id,date,serviceId,serviceName,price,notes}]}
};

// -------------------- Storage Layer --------------------
function loadDB() {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return defaultDB;
    const parsed = JSON.parse(raw);
    // Backfill defaults if missing
    return {
      settings: { ...defaultSettings, ...(parsed.settings || {}) },
      clients: Array.isArray(parsed.clients) ? parsed.clients : [],
    };
  } catch (e) {
    console.error('Failed to load DB', e);
    return defaultDB;
  }
}

function saveDB(db) {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(db));
  } catch (e) {
    console.error('Failed to save DB', e);
  }
}

// -------------------- UI Primitives --------------------
function Card({ children, className = '' }) {
  return (
    <div className={`bg-white rounded-2xl shadow-sm p-4 ${className}`}>{children}</div>
  );
}

function Button({ children, className = '', onClick, type = 'button' }) {
  return (
    <button type={type} onClick={onClick} className={`px-4 py-2 rounded-2xl shadow-sm border border-gray-200 active:scale-[0.99] ${className}`}>
      {children}
    </button>
  );
}

function Input({ label, value, onChange, type = 'text', placeholder = '', required = false }) {
  return (
    <label className="block text-sm">
      <span className="text-gray-600">{label}</span>
      <input
        className="mt-1 w-full border border-gray-300 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-pink-300"
        type={type}
        value={value}
        placeholder={placeholder}
        required={required}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}

function Textarea({ label, value, onChange, placeholder = '' }) {
  return (
    <label className="block text-sm">
      <span className="text-gray-600">{label}</span>
      <textarea
        className="mt-1 w-full border border-gray-300 rounded-xl px-3 py-2 h-24 focus:outline-none focus:ring-2 focus:ring-pink-300"
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}

function SectionTitle({ children }) {
  return <h2 className="text-xl font-semibold text-gray-800 mb-3">{children}</h2>;
}

// -------------------- Forms --------------------
function ClientForm({ onSubmit, initial }) {
  const [name, setName] = useState(initial?.name || '');
  const [phone, setPhone] = useState(initial?.phone || '');
  const [email, setEmail] = useState(initial?.email || '');
  const [birthday, setBirthday] = useState(initial?.birthday || '');
  const [notes, setNotes] = useState(initial?.notes || '');

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit({ name, phone, email, birthday, notes });
      }}
      className="space-y-3"
    >
      <Input label="Nombre" value={name} onChange={setName} required placeholder="Ej. María López" />
      <Input label="Teléfono" value={phone} onChange={setPhone} placeholder="+34..." />
      <Input label="Email" value={email} onChange={setEmail} type="email" placeholder="cliente@email.com" />
      <Input label="Cumpleaños" value={birthday} onChange={setBirthday} type="date" />
      <Textarea label="Notas" value={notes} onChange={setNotes} placeholder="Preferencias, alergias, etc." />
      <div className="flex gap-2">
        <Button className="bg-pink-500 text-white">Guardar cliente</Button>
      </div>
    </form>
  );
}

function VisitForm({ onSubmit, services, currency, initial }) {
  const [serviceId, setServiceId] = useState(initial?.serviceId || services[0]?.id || '');
  const [price, setPrice] = useState(initial?.price ?? services.find(s=>s.id===serviceId)?.price ?? 0);
  const [date, setDate] = useState(initial?.date || todayISO());
  const [notes, setNotes] = useState(initial?.notes || '');

  useEffect(()=>{
    const svc = services.find(s=>s.id===serviceId);
    if (svc && (initial?.price === undefined)) setPrice(svc.price || 0);
  }, [serviceId]);

  return (
    <form
      onSubmit={(e) => { e.preventDefault(); onSubmit({ serviceId, price: Number(price || 0), date, notes }); }}
      className="space-y-3"
    >
      <label className="block text-sm">
        <span className="text-gray-600">Servicio</span>
        <select
          className="mt-1 w-full border border-gray-300 rounded-xl px-3 py-2"
          value={serviceId}
          onChange={(e)=>setServiceId(e.target.value)}
        >
          {services.map(s => (
            <option key={s.id} value={s.id}>{s.name} ({formatCurrency(s.price, currency)})</option>
          ))}
        </select>
      </label>

      <Input label={`Precio (${currency})`} type="number" value={price} onChange={(v)=>setPrice(v)} />
      <Input label="Fecha" type="date" value={date} onChange={setDate} />
      <Textarea label="Notas" value={notes} onChange={setNotes} placeholder="Diseño, color, extras..." />
      <Button className="bg-pink-500 text-white">Guardar visita</Button>
    </form>
  );
}

// -------------------- Screens --------------------
function Dashboard({ db }) {
  const { clients, settings } = db;

  const totalClients = clients.length;
  const allVisits = clients.flatMap(c => (c.visits || []).map(v => ({...v, clientId: c.id, clientName: c.name})));
  const month = monthKey(todayISO());
  const incomeThisMonth = allVisits
    .filter(v => monthKey(v.date) === month)
    .reduce((sum, v) => sum + Number(v.price || 0), 0);

  const recentVisits = allVisits
    .sort((a,b) => new Date(b.date) - new Date(a.date))
    .slice(0, 5);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <Card>
          <div className="text-sm text-gray-600">Total clientes</div>
          <div className="text-2xl font-semibold">{totalClients}</div>
        </Card>
        <Card>
          <div className="text-sm text-gray-600">Ingresos (mes)</div>
          <div className="text-2xl font-semibold">{formatCurrency(incomeThisMonth, settings.currency)}</div>
        </Card>
      </div>

      <Card>
        <SectionTitle>Últimas visitas</SectionTitle>
        {recentVisits.length === 0 && <div className="text-gray-500 text-sm">Aún no hay visitas registradas.</div>}
        <ul className="divide-y">
          {recentVisits.map(v => (
            <li key={v.id} className="py-2 flex items-center justify-between">
              <div>
                <div className="font-medium">{v.clientName}</div>
                <div className="text-sm text-gray-600">{v.serviceName || v.serviceId} · {new Date(v.date).toLocaleDateString()}</div>
              </div>
              <div className="font-medium">{formatCurrency(v.price, settings.currency)}</div>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}

function Clients({ db, setDB }) {
  const { clients, settings } = db;
  const [query, setQuery] = useState('');
  const [mode, setMode] = useState('list'); // list | new | detail | edit
  const [currentId, setCurrentId] = useState(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return clients;
    return clients.filter(c =>
      (c.name || '').toLowerCase().includes(q) ||
      (c.phone || '').toLowerCase().includes(q) ||
      (c.email || '').toLowerCase().includes(q)
    );
  }, [clients, query]);

  const openDetail = (id) => { setCurrentId(id); setMode('detail'); };

  const createClient = (payload) => {
    const newClient = {
      id: uid(),
      createdAt: new Date().toISOString(),
      visits: [],
      ...payload,
    };
    const next = { ...db, clients: [newClient, ...db.clients] };
    setDB(next);
  };

  const updateClient = (id, payload) => {
    const next = { ...db, clients: db.clients.map(c => c.id === id ? { ...c, ...payload } : c) };
    setDB(next);
  };

  const deleteClient = (id) => {
    if (!confirm('¿Eliminar cliente y su historial?')) return;
    const next = { ...db, clients: db.clients.filter(c => c.id !== id) };
    setDB(next);
    setMode('list');
  };

  const addVisit = (clientId, visitPayload) => {
    const svc = db.settings.services.find(s => s.id === visitPayload.serviceId);
    const v = {
      id: uid(),
      serviceName: svc?.name || visitPayload.serviceId,
      ...visitPayload,
    };
    const next = {
      ...db,
      clients: db.clients.map(c => c.id === clientId ? { ...c, visits: [v, ...(c.visits || [])] } : c)
    };
    setDB(next);
  };

  const editVisit = (clientId, visitId, visitPayload) => {
    const svc = db.settings.services.find(s => s.id === visitPayload.serviceId);
    const next = {
      ...db,
      clients: db.clients.map(c => c.id === clientId ? {
        ...c,
        visits: (c.visits || []).map(v => v.id === visitId ? { ...v, serviceName: svc?.name || visitPayload.serviceId, ...visitPayload } : v)
      } : c)
    };
    setDB(next);
  };

  const deleteVisit = (clientId, visitId) => {
    if (!confirm('¿Eliminar esta visita?')) return;
    const next = {
      ...db,
      clients: db.clients.map(c => c.id === clientId ? { ...c, visits: (c.visits || []).filter(v => v.id !== visitId) } : c)
    };
    setDB(next);
  };

  if (mode === 'new') {
    return (
      <div className="space-y-4">
        <Button className="bg-gray-100" onClick={()=>setMode('list')}>← Volver</Button>
        <Card>
          <SectionTitle>Nuevo cliente</SectionTitle>
          <ClientForm onSubmit={(p)=>{ createClient(p); setMode('list'); }} />
        </Card>
      </div>
    );
  }

  if (mode === 'detail') {
    const client = clients.find(c => c.id === currentId);
    if (!client) return <div>Cliente no encontrado.</div>;

    const [showEdit, setShowEdit] = useState(false);

    return (
      <div className="space-y-4">
        <div className="flex gap-2">
          <Button className="bg-gray-100" onClick={()=>setMode('list')}>← Volver</Button>
          <Button className="bg-yellow-100" onClick={()=>setShowEdit(true)}>Editar</Button>
          <Button className="bg-red-100" onClick={()=>deleteClient(client.id)}>Eliminar</Button>
        </div>

        <Card>
          <SectionTitle>{client.name}</SectionTitle>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
            <div><span className="text-gray-500">Teléfono:</span> {client.phone || '—'}</div>
            <div><span className="text-gray-500">Email:</span> {client.email || '—'}</div>
            <div><span className="text-gray-500">Cumpleaños:</span> {client.birthday ? new Date(client.birthday).toLocaleDateString() : '—'}</div>
            <div><span className="text-gray-500">Alta:</span> {new Date(client.createdAt).toLocaleDateString()}</div>
          </div>
          {client.notes && <div className="mt-2 text-sm"><span className="text-gray-500">Notas:</span> {client.notes}</div>}
        </Card>

        <Card>
          <div className="flex items-center justify-between mb-3">
            <SectionTitle>Historial de servicios</SectionTitle>
            <Button className="bg-pink-500 text-white" onClick={()=>setShowEdit('add-visit')}>+ Añadir visita</Button>
          </div>
          {(client.visits || []).length === 0 && <div className="text-gray-500 text-sm">Sin visitas todavía.</div>}
          <ul className="divide-y">
            {(client.visits || []).map(v => (
              <li key={v.id} className="py-3">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-medium">{v.serviceName}</div>
                    <div className="text-sm text-gray-600">{new Date(v.date).toLocaleDateString()}</div>
                    {v.notes && <div className="text-sm text-gray-700">{v.notes}</div>}
                  </div>
                  <div className="text-right">
                    <div className="font-semibold">{formatCurrency(v.price, settings.currency)}</div>
                    <div className="flex gap-2 mt-2 justify-end">
                      <Button className="bg-yellow-100" onClick={()=>setShowEdit({ type:'edit-visit', visitId: v.id })}>Editar</Button>
                      <Button className="bg-red-100" onClick={()=>deleteVisit(client.id, v.id)}>Borrar</Button>
                    </div>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </Card>

        {/* Modals (simple inline) */}
        {showEdit === true && (
          <Card>
            <SectionTitle>Editar cliente</SectionTitle>
            <ClientForm
              initial={client}
              onSubmit={(p)=>{ updateClient(client.id, p); setShowEdit(false); }}
            />
            <div className="mt-3">
              <Button className="bg-gray-100" onClick={()=>setShowEdit(false)}>Cancelar</Button>
            </div>
          </Card>
        )}
        {showEdit === 'add-visit' && (
          <Card>
            <SectionTitle>Nueva visita</SectionTitle>
            <VisitForm
              services={settings.services}
              currency={settings.currency}
              onSubmit={(p)=>{ addVisit(client.id, p); setShowEdit(false); }}
            />
            <div className="mt-3">
              <Button className="bg-gray-100" onClick={()=>setShowEdit(false)}>Cancelar</Button>
            </div>
          </Card>
        )}
        {typeof showEdit === 'object' && showEdit?.type === 'edit-visit' && (
          (()=>{
            const v = (client.visits || []).find(x=>x.id===showEdit.visitId);
            if (!v) return null;
            return (
              <Card>
                <SectionTitle>Editar visita</SectionTitle>
                <VisitForm
                  services={settings.services}
                  currency={settings.currency}
                  initial={v}
                  onSubmit={(p)=>{ editVisit(client.id, v.id, p); setShowEdit(false); }}
                />
                <div className="mt-3">
                  <Button className="bg-gray-100" onClick={()=>setShowEdit(false)}>Cancelar</Button>
                </div>
              </Card>
            );
          })()
        )}
      </div>
    );
  }

  // Default: list
  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <div className="flex-1">
          <input
            value={query}
            onChange={(e)=>setQuery(e.target.value)}
            placeholder="Buscar por nombre, teléfono o email"
            className="w-full border border-gray-300 rounded-2xl px-4 py-2"
          />
        </div>
        <Button className="bg-pink-500 text-white" onClick={()=>setMode('new')}>+ Cliente</Button>
      </div>

      <Card>
        <ul className="divide-y">
          {filtered.map(c => (
            <li key={c.id} className="py-3 flex items-center justify-between">
              <div>
                <div className="font-medium">{c.name}</div>
                <div className="text-sm text-gray-600">{c.phone || '—'} · {c.email || '—'}</div>
              </div>
              <Button className="bg-gray-100" onClick={()=>openDetail(c.id)}>Abrir</Button>
            </li>
          ))}
          {filtered.length === 0 && (
            <li className="py-3 text-sm text-gray-500">No hay resultados.</li>
          )}
        </ul>
      </Card>
    </div>
  );
}

function Reports({ db }) {
  const { clients, settings } = db;
  const allVisits = clients.flatMap(c => c.visits || []);

  // Monthly income (last 6 months)
  const months = [...new Set(allVisits.map(v => monthKey(v.date)))].sort();
  const last6 = months.slice(-6);
  const monthly = last6.map(m => ({
    month: m,
    income: allVisits.filter(v => monthKey(v.date) === m).reduce((s,v)=>s+Number(v.price||0),0)
  }));

  // Top services
  const counts = {};
  allVisits.forEach(v => { counts[v.serviceName] = (counts[v.serviceName] || 0) + 1; });
  const topServices = Object.entries(counts).sort((a,b)=>b[1]-a[1]).slice(0,5);

  // Top clientes por frecuencia
  const freq = {};
  clients.forEach(c => { freq[c.name] = (c.visits||[]).length; });
  const topClients = Object.entries(freq).sort((a,b)=>b[1]-a[1]).slice(0,5);

  return (
    <div className="space-y-4">
      <Card>
        <SectionTitle>Ingresos últimos meses</SectionTitle>
        {monthly.length === 0 ? (
          <div className="text-gray-500 text-sm">Aún no hay datos.</div>
        ) : (
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthly}>
                <XAxis dataKey="month" />
                <YAxis />
                <Tooltip formatter={(v)=>formatCurrency(v, settings.currency)} />
                <Bar dataKey="income" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </Card>

      <div className="grid md:grid-cols-2 gap-4">
        <Card>
          <SectionTitle>Servicios más solicitados</SectionTitle>
          {topServices.length===0 && <div className="text-gray-500 text-sm">Sin datos.</div>}
          <ul className="text-sm">
            {topServices.map(([name, cnt]) => (
              <li key={name} className="py-1 flex justify-between"><span>{name}</span><span className="font-medium">{cnt}</span></li>
            ))}
          </ul>
        </Card>
        <Card>
          <SectionTitle>Clientes más frecuentes</SectionTitle>
          {topClients.length===0 && <div className="text-gray-500 text-sm">Sin datos.</div>}
          <ul className="text-sm">
            {topClients.map(([name, cnt]) => (
              <li key={name} className="py-1 flex justify-between"><span>{name}</span><span className="font-medium">{cnt}</span></li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}

function Settings({ db, setDB }) {
  const { settings } = db;
  const [currency, setCurrency] = useState(settings.currency);
  const [services, setServices] = useState(settings.services);
  const [salonName, setSalonName] = useState(settings.salonName);

  const addService = () => setServices([{ id: uid(), name: '', price: 0 }, ...services]);
  const updateService = (id, payload) => setServices(services.map(s => s.id===id ? { ...s, ...payload } : s));
  const deleteService = (id) => setServices(services.filter(s => s.id !== id));

  const save = () => setDB({ ...db, settings: { currency, services, salonName } });

  return (
    <div className="space-y-4">
      <Card>
        <SectionTitle>Datos del salón</SectionTitle>
        <Input label="Nombre del salón" value={salonName} onChange={setSalonName} />
      </Card>

      <Card>
        <SectionTitle>Preferencias</SectionTitle>
        <label className="block text-sm">
          <span className="text-gray-600">Moneda</span>
          <select className="mt-1 w-full border border-gray-300 rounded-xl px-3 py-2" value={currency} onChange={(e)=>setCurrency(e.target.value)}>
            {['EUR','USD','GBP','MXN','ARS','CLP'].map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>
      </Card>

      <Card>
        <div className="flex items-center justify-between mb-2">
          <SectionTitle>Servicios</SectionTitle>
          <Button className="bg-pink-500 text-white" onClick={addService}>+ Servicio</Button>
        </div>
        <div className="space-y-3">
          {services.map(s => (
            <div key={s.id} className="grid grid-cols-12 gap-2 items-end">
              <div className="col-span-6">
                <Input label="Nombre" value={s.name} onChange={(v)=>updateService(s.id, { name: v })} />
              </div>
              <div className="col-span-4">
                <Input label="Precio" type="number" value={s.price} onChange={(v)=>updateService(s.id, { price: Number(v || 0) })} />
              </div>
              <div className="col-span-2">
                <Button className="bg-red-100 w-full" onClick={()=>deleteService(s.id)}>Borrar</Button>
              </div>
            </div>
          ))}
          {services.length===0 && <div className="text-sm text-gray-500">Añade tu primer servicio.</div>}
        </div>
      </Card>

      <div className="flex gap-2">
        <Button className="bg-pink-500 text-white" onClick={save}>Guardar cambios</Button>
      </div>
    </div>
  );
}

// -------------------- Root App --------------------
export default function App() {
  const [db, setDBState] = useState(loadDB());
  const [tab, setTab] = useState('dashboard'); // dashboard | clients | reports | settings

  // persist whenever db changes
  useEffect(()=>{ saveDB(db); }, [db]);

  const setDB = (next) => setDBState(next);

  return (
    <div className="min-h-screen bg-rose-50 text-gray-900">
      <header className="sticky top-0 z-10 backdrop-blur bg-rose-50/80 border-b border-rose-100">
        <div className="max-w-4xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="text-lg font-semibold">💅 {db.settings.salonName} · CRM</div>
          <nav className="hidden md:flex gap-2">
            <Button className={`${tab==='dashboard'?'bg-pink-500 text-white':'bg-white'}`} onClick={()=>setTab('dashboard')}>Dashboard</Button>
            <Button className={`${tab==='clients'?'bg-pink-500 text-white':'bg-white'}`} onClick={()=>setTab('clients')}>Clientes</Button>
            <Button className={`${tab==='reports'?'bg-pink-500 text-white':'bg-white'}`} onClick={()=>setTab('reports')}>Reportes</Button>
            <Button className={`${tab==='settings'?'bg-pink-500 text-white':'bg-white'}`} onClick={()=>setTab('settings')}>Ajustes</Button>
          </nav>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-6">
        {tab === 'dashboard' && <Dashboard db={db} />}
        {tab === 'clients' && <Clients db={db} setDB={setDB} />}
        {tab === 'reports' && <Reports db={db} />}
        {tab === 'settings' && <Settings db={db} setDB={setDB} />}
      </main>

      {/* Bottom Nav for mobile */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 border-t border-rose-100 bg-white/90 backdrop-blur">
        <div className="max-w-4xl mx-auto grid grid-cols-4 gap-2 p-2">
          <Button className={`${tab==='dashboard'?'bg-pink-500 text-white':'bg-rose-50'}`} onClick={()=>setTab('dashboard')}>Inicio</Button>
          <Button className={`${tab==='clients'?'bg-pink-500 text-white':'bg-rose-50'}`} onClick={()=>setTab('clients')}>Clientes</Button>
          <Button className={`${tab==='reports'?'bg-pink-500 text-white':'bg-rose-50'}`} onClick={()=>setTab('reports')}>Reportes</Button>
          <Button className={`${tab==='settings'?'bg-pink-500 text-white':'bg-rose-50'}`} onClick={()=>setTab('settings')}>Ajustes</Button>
        </div>
      </div>
    </div>
  );
}
