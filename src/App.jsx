import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  ClipboardList,
  BellRing,
  Crosshair,
  Building2,
  LogOut,
  Plus,
  Search,
  Phone,
  CheckCircle2,
  AlertTriangle,
  Lock,
  ChevronRight,
  X,
  RefreshCw,
  ShieldCheck,
  Wrench,
  CalendarDays,
  ChevronLeft,
  List,
  Mail,
  Copy,
  Link2,
  Send,
  Tag,
  Printer,
  Repeat,
  Truck,
  UserCheck,
  BarChart3,
  Globe,
  ExternalLink,
  Clock
} from 'lucide-react';

// ============================================================================
// CONFIGURATION SUPABASE FREE (CLIENT AUTONOME SANS DÉPENDANCE EXTERNE)
// ============================================================================
const DEFAULT_SUPABASE_URL = 'https://ayhzznccwqqyixjbbkff.supabase.co';
const DEFAULT_SUPABASE_ANON_KEY = 'sb_publishable_lUJnNrMIbIF7mBpngzPAJQ_ihWKBfJS';

function getSavedSupabaseConfig() {
  try {
    const url = (localStorage.getItem('usgolf_sb_url') || DEFAULT_SUPABASE_URL).trim();
    const anonKey = (localStorage.getItem('usgolf_sb_anon_key') || DEFAULT_SUPABASE_ANON_KEY).trim();
    return { url, anonKey };
  } catch {
    return { url: DEFAULT_SUPABASE_URL, anonKey: DEFAULT_SUPABASE_ANON_KEY };
  }
}

function createLiteSupabaseClient(getConfig) {
  let currentSession = null;

  const getHeaders = () => {
    const { anonKey } = getConfig();
    const token = currentSession?.access_token || anonKey;
    return {
      apikey: anonKey,
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    };
  };

  return {
    auth: {
      async getSession() {
        return { data: { session: currentSession }, error: null };
      },
      async signInWithPassword({ email, password }) {
        const { url, anonKey } = getConfig();
        if (!url || !anonKey) {
          return {
            data: { session: null },
            error: { message: 'Clé Anon Supabase manquante. Renseignez-la dans la configuration Supabase ci-dessous ou utilisez le Mode Démo.' }
          };
        }
        try {
          const res = await fetch(`${url}/auth/v1/token?grant_type=password`, {
            method: 'POST',
            headers: {
              apikey: anonKey,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({ email, password })
          });
          const data = await res.json();
          if (!res.ok) {
            return {
              data: { session: null },
              error: { message: data.error_description || data.msg || 'Identifiants invalides' }
            };
          }
          currentSession = data;
          return { data: { session: data, user: data.user }, error: null };
        } catch (err) {
          return { data: { session: null }, error: { message: err.message } };
        }
      },
      async signOut() {
        currentSession = null;
        return { error: null };
      }
    },
    from(table) {
      const state = {
        method: 'GET',
        bodyPayload: null,
        filters: [],
        orderBy: null,
        singleRow: false
      };

      const buildUrl = () => {
        const { url } = getConfig();
        const params = new URLSearchParams();
        state.filters.forEach(([col, op, val]) => {
          params.append(col, `${op}.${val}`);
        });
        if (state.orderBy) {
          params.append('order', `${state.orderBy.col}.${state.orderBy.asc ? 'asc' : 'desc'}`);
        }
        const qs = params.toString();
        return `${url}/rest/v1/${table}${qs ? `?${qs}` : ''}`;
      };

      const builder = {
        select() {
          if (state.method === 'GET') state.method = 'GET';
          return builder;
        },
        insert(payload) {
          state.method = 'POST';
          state.bodyPayload = payload;
          return builder;
        },
        update(payload) {
          state.method = 'PATCH';
          state.bodyPayload = payload;
          return builder;
        },
        delete() {
          state.method = 'DELETE';
          return builder;
        },
        eq(col, val) {
          state.filters.push([col, 'eq', val]);
          return builder;
        },
        order(col, { ascending = true } = {}) {
          state.orderBy = { col, asc: ascending };
          return builder;
        },
        single() {
          state.singleRow = true;
          return builder;
        },
        async then(resolve) {
          try {
            const { url, anonKey } = getConfig();
            if (!url || !anonKey) {
              return resolve({ data: null, error: { message: 'Clé Anon Supabase non configurée.' } });
            }
            const headers = getHeaders();
            if (state.singleRow) headers.Accept = 'application/vnd.pgrst.object+json';
            if (state.method !== 'GET') headers.Prefer = 'return=representation';

            const res = await fetch(buildUrl(), {
              method: state.method,
              headers,
              body: state.bodyPayload ? JSON.stringify(state.bodyPayload) : undefined
            });

            if (!res.ok) {
              const errData = await res.json().catch(() => ({}));
              return resolve({ data: null, error: { message: errData.message || res.statusText } });
            }
            const text = await res.text();
            const data = text ? JSON.parse(text) : null;
            return resolve({ data, error: null });
          } catch (err) {
            return resolve({ data: null, error: { message: err.message } });
          }
        }
      };

      return builder;
    }
  };
}

// Calcul de commission dépôt-vente en rayon (arrondie à l'euro supérieur, en centimes) :
// - 15 % en standard
// - 10 % au-delà de 400 €
// - 15 € minimum sous 100 €
function computeConsignmentSplit(salePriceCents) {
  const safeCents = Math.max(0, Math.round(Number(salePriceCents) || 0));
  if (safeCents === 0) {
    return {
      salePriceCents: 0,
      commissionCents: 0,
      clientPayoutCents: 0,
      rateLabel: '15 %'
    };
  }

  const salePriceEur = safeCents / 100;
  let commissionEur = 0;
  let rateLabel = '15 %';

  if (salePriceEur > 400) {
    commissionEur = Math.ceil(salePriceEur * 0.10);
    rateLabel = '10 % (> 400 €)';
  } else if (salePriceEur < 100) {
    commissionEur = Math.max(15, Math.ceil(salePriceEur * 0.15));
    rateLabel = salePriceEur * 0.15 < 15 ? 'Min. 15 € (< 100 €)' : '15 %';
  } else {
    commissionEur = Math.ceil(salePriceEur * 0.15);
    rateLabel = '15 %';
  }

  const commissionCents = commissionEur * 100;
  const clientPayoutCents = Math.max(0, safeCents - commissionCents);
  return {
    salePriceCents: safeCents,
    commissionCents,
    clientPayoutCents,
    rateLabel
  };
}

const supabase = createLiteSupabaseClient(getSavedSupabaseConfig);

// ============================================================================
// CONSTANTES MÉTIER & DONNÉES DE DÉMONSTRATION
// ============================================================================
const CATEGORIES = ['Club', 'Chaussures', 'Sac', 'Technologie', 'Chariot', 'Atelier', 'Vêtements', 'Accessoires'];

const STATUSES = [
  'À commander',
  'Commandée',
  'En reliquat',
  'Reçue',
  'Client prévenu',
  'Remise au client',
  'Annulée'
];

const FITTING_STATUSES = ['Prévu', 'Réalisé', 'Converti en commande', 'Annulé'];

const FITTING_SLOTS = ['10:00', '11:00', '12:00', '14:00', '15:00', '16:00', '17:00', '18:00'];

const FITTING_TYPES = [
  'Fitting Driver & Bois de parcours (45 min)',
  'Fitting Série de fers (1h)',
  'Fitting Wedges & Petit jeu (45 min)',
  'Fitting Putter (45 min)',
  'Fitting Sac Complet TrackMan (1h30)'
];

const DEFAULT_STORE_FITTING_POLICIES = {
  bordeaux: { isPaid: false, priceEur: 0, deductible: true, paymentUrl: '' },
  paris: { isPaid: true, priceEur: 60, deductible: true, paymentUrl: '' },
  cannes: { isPaid: true, priceEur: 60, deductible: true, paymentUrl: '' },
  toulouse: { isPaid: false, priceEur: 0, deductible: true, paymentUrl: '' },
  lyon: { isPaid: true, priceEur: 50, deductible: true, paymentUrl: '' },
  'graves-sauternais': { isPaid: false, priceEur: 0, deductible: true, paymentUrl: '' }
};

const DEFAULT_SUPPLIERS = [
  'Ping',
  'TaylorMade',
  'Titleist',
  'Callaway',
  'Cobra',
  'Mizuno',
  'Srixon / Cleveland',
  'Wilson',
  'FootJoy',
  'Under Armour',
  'Adidas Golf',
  'Nike Golf',
  'Puma Golf',
  'Ecco',
  'Sun Mountain',
  'Motocaddy',
  'Powakaddy',
  'JuCad',
  'Bushnell',
  'Garmin',
  'Golf Pride',
  'Lamkin'
];

const CATEGORY_SPEC_CONFIG = {
  Club: [
    { key: 'shaft', label: 'Shaft', placeholder: 'Ex. Project X LZ 5.5 / Ventus Blue 6S' },
    { key: 'flex', label: 'Flex', placeholder: 'R / S / X / A / L' },
    { key: 'length', label: 'Longueur / Lie', placeholder: 'Standard / +0.5" / 2° Up' },
    { key: 'grip', label: 'Grip', placeholder: 'MCC Plus4 Midsize' }
  ],
  Chaussures: [
    { key: 'shaft', label: 'Pointure (EU / UK)', placeholder: 'Ex. 43 EU / 9 UK' },
    { key: 'flex', label: 'Largeur', placeholder: 'Medium (M) / Wide (W)' },
    { key: 'length', label: 'Coloris', placeholder: 'Blanc / Marine' },
    { key: 'grip', label: 'Semelle / Crampons', placeholder: 'Sans crampons / Softspikes' }
  ],
  Sac: [
    { key: 'shaft', label: 'Type de sac', placeholder: 'Trépied / Chariot / Tour / Voyage' },
    { key: 'flex', label: 'Coloris', placeholder: 'Noir / Gris / Blanc' },
    { key: 'length', label: 'Personnalisation', placeholder: 'Broderie poche avant' },
    { key: 'grip', label: 'Accessoire inclus', placeholder: 'Housse pluie / Sangle double' }
  ],
  Technologie: [
    { key: 'shaft', label: 'Modèle / Version', placeholder: 'Ex. Approach S70 47mm / Pro X3+' },
    { key: 'flex', label: 'Coloris', placeholder: 'Noir / Blanc' },
    { key: 'length', label: 'Option / Pack', placeholder: 'Avec capteurs CT10' },
    { key: 'grip', label: 'N° Série / Réf', placeholder: 'Optionnel' }
  ],
  Chariot: [
    { key: 'shaft', label: 'Motorisation / Batterie', placeholder: 'Lithium 18 trous / 36 trous' },
    { key: 'flex', label: 'Coloris cadre', placeholder: 'Titane / Noir mat / Blanc' },
    { key: 'length', label: 'Frein / Option', placeholder: 'Avec frein / Télécommande' },
    { key: 'grip', label: 'Accessoires', placeholder: 'Porte-parapluie / Porte-carte' }
  ],
  Atelier: [
    { key: 'shaft', label: 'Prestation atelier', placeholder: 'Regripping / Reshafting / Loft-Lie' },
    { key: 'flex', label: 'Shaft / Grip monté', placeholder: 'Tour Velvet Standard' },
    { key: 'length', label: 'Longueur / Épaisseur', placeholder: '+2 tours de scotch' },
    { key: 'grip', label: 'Quantité clubs', placeholder: 'Ex. 7 clubs (5-PW + GW)' }
  ],
  Vêtements: [
    { key: 'shaft', label: 'Taille', placeholder: 'S / M / L / XL / XXL' },
    { key: 'flex', label: 'Coloris', placeholder: 'Marine / Blanc / Noir' },
    { key: 'length', label: 'Coupe', placeholder: 'Regular / Slim' },
    { key: 'grip', label: 'Broderie / Logo', placeholder: 'Logo US Golf' }
  ],
  Accessoires: [
    { key: 'shaft', label: 'Taille / Main', placeholder: 'Main gauche M / ML' },
    { key: 'flex', label: 'Coloris', placeholder: 'Blanc / Noir' },
    { key: 'length', label: 'Conditionnement', placeholder: 'Boîte de 12 / Lot de 3' },
    { key: 'grip', label: 'Spécification', placeholder: 'Marquage personnalisé' }
  ]
};

const QUICK_ACCESS_ACCOUNTS = [
  { id: 'bordeaux', city: 'Bordeaux', label: 'US Golf Bordeaux', email: 'bordeaux@usgolf.fr' },
  { id: 'paris', city: 'Paris', label: 'US Golf Paris', email: 'paris@usgolf.fr' },
  { id: 'cannes', city: 'Cannes', label: 'US Golf Cannes', email: 'cannes@usgolf.fr' },
  { id: 'toulouse', city: 'Toulouse', label: 'US Golf Toulouse', email: 'toulouse@usgolf.fr' },
  { id: 'lyon', city: 'Lyon', label: 'US Golf Lyon', email: 'lyon@usgolf.fr' },
  { id: 'graves', city: 'Graves', label: 'ProShop Graves & Sauternais', email: 'graves@usgolf.fr' },
  { id: 'direction', city: 'Direction', label: 'Direction Réseau (6 sites)', email: 'direction@usgolf.fr', isDirector: true }
];

const DEMO_STORES = [
  { id: 'bordeaux', name: 'US Golf Bordeaux', city: 'Bordeaux', pin_code: '2026' },
  { id: 'paris', name: 'US Golf Paris', city: 'Paris', pin_code: '2026' },
  { id: 'cannes', name: 'US Golf Cannes', city: 'Cannes', pin_code: '2026' },
  { id: 'toulouse', name: 'US Golf Toulouse', city: 'Toulouse', pin_code: '2026' },
  { id: 'lyon', name: 'US Golf Lyon', city: 'Lyon', pin_code: '2026' },
  { id: 'graves-sauternais', name: 'ProShop Graves & Sauternais', city: 'Graves', pin_code: '2026' }
];

const DEMO_ORDERS = [
  // --- BORDEAUX ---
  {
    id: 'demo-ord-1',
    store_id: 'bordeaux',
    date: '2026-12-02',
    kind: 'Commande',
    category: 'Club',
    supplier: 'Ping',
    client: 'DUFOUR MARC',
    phone: '0614253647',
    email: 'marc.dufour@exemple.fr',
    product: 'SÉRIE PING G430 5-PW ACIER AWT 2.0 R',
    total: 99900,
    deposit: 30000,
    status: 'Reçue',
    due: '2026-12-11',
    notes: 'Réglage lie +1° bleu confirmé par fitting',
    items: [
      {
        name: 'Série Ping G430 5-PW',
        qty: 1,
        status: 'Reçue',
        fit: { shaft: 'AWT 2.0', flex: 'R', length: 'Standard', grip: 'Golf Pride Tour Velvet' }
      }
    ],
    updated_by: 'Quentin'
  },
  {
    id: 'demo-ord-2',
    store_id: 'bordeaux',
    date: '2026-12-03',
    kind: 'SAV',
    category: 'Technologie',
    supplier: 'Bushnell',
    client: 'LAURENT SOPHIE',
    phone: '0688412290',
    email: 'sophie.laurent@exemple.fr',
    product: 'TÉLÉMÈTRE PRO X3+ (ÉCRAN DÉFAILLANT)',
    total: 0,
    deposit: 0,
    status: 'Commandée',
    due: '2026-12-16',
    notes: 'RMA Bushnell #FR-88412 envoyé',
    items: [],
    updated_by: 'Benjamin'
  },
  {
    id: 'demo-ord-3',
    store_id: 'bordeaux',
    date: '2026-12-04',
    kind: 'Devis client',
    category: 'Chariot',
    supplier: 'JuCad',
    client: 'BERNARD PHILIPPE',
    phone: '0645129833',
    email: 'p.bernard33@exemple.fr',
    product: 'CHARIOT JUCAD TITAN + FREIN + PORTE-PARAPLUIE',
    total: 429000,
    deposit: 0,
    status: 'À commander',
    due: '2026-12-14',
    notes: 'Devis remis en magasin - attente accord client',
    items: [],
    updated_by: 'Quentin'
  },
  {
    id: 'demo-ord-6',
    store_id: 'bordeaux',
    date: '2026-11-18',
    kind: 'Commande',
    category: 'Club',
    supplier: 'Titleist',
    client: 'CASTEX LAURENT',
    phone: '0611223344',
    email: 'laurent.castex33@exemple.fr',
    product: 'SÉRIE T200 5-PW + 3 WEDGES VOKEY SM10',
    total: 184000,
    deposit: 184000,
    status: 'Remise au client',
    due: '2026-11-28',
    notes: 'Suite fitting Quentin - Soldé en caisse',
    items: [],
    updated_by: 'Quentin'
  },
  {
    id: 'demo-ord-7',
    store_id: 'bordeaux',
    date: '2026-10-14',
    kind: 'Commande',
    category: 'Chariot',
    supplier: 'Motocaddy',
    client: 'PERRIN GENEVIÈVE',
    phone: '0698765432',
    email: 'g.perrin@exemple.fr',
    product: 'CHARIOT M7 GPS REMOTE LITHIUM',
    total: 149900,
    deposit: 149900,
    status: 'Remise au client',
    due: '2026-10-22',
    notes: 'Livré et paramétré en magasin',
    items: [],
    updated_by: 'Benjamin'
  },
  {
    id: 'demo-ord-8',
    store_id: 'bordeaux',
    date: '2026-12-07',
    kind: 'Commande',
    category: 'Atelier',
    supplier: 'Golf Pride',
    client: 'MOREAU JULIEN',
    phone: '0622849103',
    email: 'julien.moreau@exemple.fr',
    product: 'REGRIPPING COMPLET 13 CLUBS MCC PLUS4 MIDSIZE',
    total: 24500,
    deposit: 24500,
    status: 'Client prévenu',
    due: '2026-12-10',
    notes: 'Atelier terminé, prêt pour retrait',
    items: [],
    updated_by: 'Benjamin'
  },

  // --- PARIS ---
  {
    id: 'demo-ord-4',
    store_id: 'paris',
    date: '2026-12-01',
    kind: 'Commande',
    category: 'Club',
    supplier: 'Titleist',
    client: 'MERCIER ANTOINE',
    phone: '0650918273',
    email: 'a.mercier@exemple.fr',
    product: 'DRIVER GT2 10° TENSEI 1K BLUE 55 S',
    total: 64900,
    deposit: 20000,
    status: 'Client prévenu',
    due: '2026-12-10',
    notes: 'SMS envoyé ce matin',
    items: [],
    updated_by: 'Thomas'
  },
  {
    id: 'demo-ord-9',
    store_id: 'paris',
    date: '2026-12-05',
    kind: 'Commande',
    category: 'Club',
    supplier: 'TaylorMade',
    client: 'DE LA ROCHE HUGUES',
    phone: '0607182930',
    email: 'h.delaroche@exemple.fr',
    product: 'SÉRIE P790 4-PW + DRIVER QI10 LS VENTUS BLACK 6X',
    total: 229000,
    deposit: 80000,
    status: 'Commandée',
    due: '2026-12-18',
    notes: 'Montage custom TaylorMade UK',
    items: [
      {
        name: 'Série P790 + Driver Qi10 LS',
        qty: 1,
        status: 'Commandée',
        fit: { shaft: 'Dynamic Gold 120 X100', flex: 'X', length: '+0.5"', grip: 'Z-Grip Cord' }
      }
    ],
    updated_by: 'Thomas'
  },
  {
    id: 'demo-ord-10',
    store_id: 'paris',
    date: '2026-11-12',
    kind: 'Commande',
    category: 'Technologie',
    supplier: 'Garmin',
    client: 'LEFEBVRE VALÉRIE',
    phone: '0644556677',
    email: 'v.lefebvre@exemple.fr',
    product: 'MONTRE APPROACH S70 47MM + CAPTEURS CT10',
    total: 94900,
    deposit: 94900,
    status: 'Remise au client',
    due: '2026-11-18',
    notes: 'Soldé en caisse',
    items: [],
    updated_by: 'Sarah'
  },
  {
    id: 'demo-ord-11',
    store_id: 'paris',
    date: '2026-09-25',
    kind: 'Commande',
    category: 'Club',
    supplier: 'Mizuno',
    client: 'FONTAINE MAXIME',
    phone: '0619283746',
    email: 'm.fontaine@exemple.fr',
    product: 'SÉRIE MIZUNO PRO 243 4-PW PROJECT X 6.0',
    total: 158000,
    deposit: 158000,
    status: 'Remise au client',
    due: '2026-10-08',
    notes: 'Fitting TrackMan Paris',
    items: [],
    updated_by: 'Thomas'
  },

  // --- CANNES ---
  {
    id: 'demo-ord-12',
    store_id: 'cannes',
    date: '2026-12-04',
    kind: 'Commande',
    category: 'Chariot',
    supplier: 'JuCad',
    client: 'ROSSI ALESSANDRO',
    phone: '0678901234',
    email: 'a.rossi@exemple.fr',
    product: 'CHARIOT JUCAD CARBON TRAVEL + SAC STAFF',
    total: 465000,
    deposit: 150000,
    status: 'Reçue',
    due: '2026-12-12',
    notes: 'Chariot monté et chargé en réserve Cannes',
    items: [],
    updated_by: 'Alexandre'
  },
  {
    id: 'demo-ord-13',
    store_id: 'cannes',
    date: '2026-11-22',
    kind: 'Commande',
    category: 'Club',
    supplier: 'Callaway',
    client: 'BEAUMONT CHANTAL',
    phone: '0632145698',
    email: 'c.beaumont@exemple.fr',
    product: 'PACK COMPLET PARADYM AI SMOKE MAX FAST LADY',
    total: 249000,
    deposit: 249000,
    status: 'Remise au client',
    due: '2026-11-30',
    notes: 'Remis avant départ stage Maroc',
    items: [],
    updated_by: 'Alexandre'
  },
  {
    id: 'demo-ord-14',
    store_id: 'cannes',
    date: '2026-12-06',
    kind: 'Commande',
    category: 'Vêtements',
    supplier: 'Under Armour',
    client: 'GOLF CLUB DE MOUGINS (CORPORATE)',
    phone: '0493001122',
    email: 'proshop@mougins-exemple.fr',
    product: 'DOTATION 24 POLOS BRODÉS ÉQUIPE',
    total: 168000,
    deposit: 50000,
    status: 'En reliquat',
    due: '2026-12-20',
    notes: 'Broderie poitrine en cours',
    items: [],
    updated_by: 'Alexandre'
  },

  // --- TOULOUSE ---
  {
    id: 'demo-ord-15',
    store_id: 'toulouse',
    date: '2026-12-03',
    kind: 'Commande',
    category: 'Club',
    supplier: 'Ping',
    client: 'FABRE SÉBASTIEN',
    phone: '0654321098',
    email: 'seb.fabre31@exemple.fr',
    product: 'DRIVER G430 MAX 10K + BOIS 3 + HYBRIDE 4',
    total: 132000,
    deposit: 40000,
    status: 'Reçue',
    due: '2026-12-11',
    notes: 'Reste 920 € à encaisser au retrait',
    items: [],
    updated_by: 'Julien'
  },
  {
    id: 'demo-ord-16',
    store_id: 'toulouse',
    date: '2026-10-28',
    kind: 'Commande',
    category: 'Club',
    supplier: 'Srixon / Cleveland',
    client: 'DELMAS CHRISTOPHE',
    phone: '0612983476',
    email: 'c.delmas@exemple.fr',
    product: 'SÉRIE SRIXON ZX5 MKII 5-PW + 2 WEDGES RTX6',
    total: 139000,
    deposit: 139000,
    status: 'Remise au client',
    due: '2026-11-06',
    notes: 'Soldé en caisse Toulouse',
    items: [],
    updated_by: 'Julien'
  },
  {
    id: 'demo-ord-17',
    store_id: 'toulouse',
    date: '2026-12-07',
    kind: 'SAV',
    category: 'Chariot',
    supplier: 'Powakaddy',
    client: 'MARTY JEAN-LUC',
    phone: '0687654321',
    email: 'jl.marty@exemple.fr',
    product: 'BATTERIE PLUG N PLAY 36 TROUS (PRISE EN CHARGE GARANTIE)',
    total: 0,
    deposit: 0,
    status: 'Commandée',
    due: '2026-12-17',
    notes: 'N° série envoyé à Powakaddy France',
    items: [],
    updated_by: 'Julien'
  },

  // --- LYON ---
  {
    id: 'demo-ord-5',
    store_id: 'lyon',
    date: '2026-11-29',
    kind: 'Commande',
    category: 'Chaussures',
    supplier: 'FootJoy',
    client: 'ROUSSEAU CLAIRE',
    phone: '0671234567',
    email: 'claire.rousseau@exemple.fr',
    product: 'CHAUSSURES PREMIERE SERIES BLANC/MARINE T.39',
    total: 23900,
    deposit: 23900,
    status: 'Remise au client',
    due: '2026-12-03',
    notes: 'Soldé en caisse',
    items: [],
    updated_by: 'Camille'
  },
  {
    id: 'demo-ord-18',
    store_id: 'lyon',
    date: '2026-12-04',
    kind: 'Commande',
    category: 'Club',
    supplier: 'Cobra',
    client: 'GIRARD NICOLAS',
    phone: '0623456789',
    email: 'n.girard69@exemple.fr',
    product: 'SÉRIE DARKSPEED 5-GW + DRIVER DARKSPEED X',
    total: 149000,
    deposit: 50000,
    status: 'Client prévenu',
    due: '2026-12-10',
    notes: 'Matériel arrivé, client passe vendredi 17h',
    items: [],
    updated_by: 'Camille'
  },
  {
    id: 'demo-ord-19',
    store_id: 'lyon',
    date: '2026-08-19',
    kind: 'Commande',
    category: 'Club',
    supplier: 'Titleist',
    client: 'BLANC ÉDOUARD',
    phone: '0699887766',
    email: 'e.blanc@exemple.fr',
    product: 'PUTTER SCOTTY CAMERON SUPER SELECT NEWPORT 2 34"',
    total: 47900,
    deposit: 47900,
    status: 'Remise au client',
    due: '2026-08-25',
    notes: 'Soldé en caisse',
    items: [],
    updated_by: 'Camille'
  },

  // --- PROSHOP GRAVES & SAUTERNAIS ---
  {
    id: 'demo-ord-20',
    store_id: 'graves-sauternais',
    date: '2026-12-05',
    kind: 'Commande',
    category: 'Sac',
    supplier: 'Sun Mountain',
    client: 'LARTIGUE HENRI',
    phone: '0641526374',
    email: 'h.lartigue@exemple.fr',
    product: 'SAC CHARIOT H2NO LITE WATERPROOF NOIR/VERT',
    total: 34900,
    deposit: 10000,
    status: 'Reçue',
    due: '2026-12-12',
    notes: 'En réserve ProShop Graves',
    items: [],
    updated_by: 'Nicolas'
  },
  {
    id: 'demo-ord-21',
    store_id: 'graves-sauternais',
    date: '2026-11-08',
    kind: 'Commande',
    category: 'Club',
    supplier: 'Ping',
    client: 'DUCOURNAU FRANÇOIS',
    phone: '0674859612',
    email: 'f.ducournau@exemple.fr',
    product: 'WEDGES GLIDE 4.0 52° & 58° + PUTTER ANSER',
    total: 61900,
    deposit: 61900,
    status: 'Remise au client',
    due: '2026-11-15',
    notes: 'Membre club Graves',
    items: [],
    updated_by: 'Nicolas'
  }
];

const DEMO_FITTINGS = [
  {
    id: 'demo-fit-1',
    store_id: 'bordeaux',
    event_kind: 'fitting',
    date: '2026-12-10',
    time_slot: '10:00',
    fitter: 'Quentin',
    client: 'MOREAU JULIEN',
    phone: '0622849103',
    email: 'julien.moreau@exemple.fr',
    brand: 'Ping',
    club_type: 'Fitting Série de fers (1h)',
    status: 'Prévu',
    notes: 'Index 11.4 - Recherche gain de dispersion'
  },
  {
    id: 'demo-fit-2',
    store_id: 'bordeaux',
    event_kind: 'fitting',
    date: '2026-12-10',
    time_slot: '14:00',
    fitter: 'Benjamin',
    client: 'GARNIER NICOLAS',
    phone: '0633194857',
    email: 'n.garnier@exemple.fr',
    brand: 'TaylorMade',
    club_type: 'Fitting Driver & Bois de parcours (45 min)',
    status: 'Réalisé',
    notes: 'Qi10 Max 10.5° Ventus TR Blue 6S validé'
  },
  {
    id: 'demo-fit-3',
    store_id: 'bordeaux',
    event_kind: 'demonstration',
    date: '2026-12-12',
    time_slot: '10:00 - 18:00',
    fitter: 'Tech Rep Titleist',
    client: 'JOURNÉE DÉMO TITLEIST GT & VOKEY',
    phone: '0556000000',
    email: '',
    brand: 'Titleist',
    club_type: 'Toute la gamme',
    status: 'Prévu',
    notes: 'Créneaux 45 min sur TrackMan'
  },
  {
    id: 'demo-fit-4',
    store_id: 'bordeaux',
    event_kind: 'fitting',
    date: '2026-11-16',
    time_slot: '11:00',
    fitter: 'Quentin',
    client: 'CASTEX LAURENT',
    phone: '0611223344',
    email: 'laurent.castex33@exemple.fr',
    brand: 'Titleist',
    club_type: 'Fitting Sac Complet TrackMan (1h30)',
    status: 'Converti en commande',
    notes: 'Commande T200 + Vokey SM10 passée'
  },
  {
    id: 'demo-fit-5',
    store_id: 'paris',
    event_kind: 'fitting',
    date: '2026-12-11',
    time_slot: '15:00',
    fitter: 'Thomas',
    client: 'DE LA ROCHE HUGUES',
    phone: '0607182930',
    email: 'h.delaroche@exemple.fr',
    brand: 'TaylorMade',
    club_type: 'Fitting Sac Complet TrackMan (1h30)',
    status: 'Converti en commande',
    notes: 'Séance 60 € déduite de la commande P790'
  },
  {
    id: 'demo-fit-6',
    store_id: 'paris',
    event_kind: 'fitting',
    date: '2026-12-14',
    time_slot: '10:00',
    fitter: 'Sarah',
    client: 'VANDENBERGHE ARTHUR',
    phone: '0661728394',
    email: 'a.vandenberghe@exemple.fr',
    brand: 'Mizuno',
    club_type: 'Fitting Série de fers (1h)',
    status: 'Prévu',
    notes: 'Réservé en ligne via le site web US Golf'
  },
  {
    id: 'demo-fit-7',
    store_id: 'cannes',
    event_kind: 'fitting',
    date: '2026-12-13',
    time_slot: '11:00',
    fitter: 'Alexandre',
    client: 'BERTIN FRANÇOISE',
    phone: '0615263748',
    email: 'f.bertin06@exemple.fr',
    brand: 'Callaway',
    club_type: 'Fitting Driver & Bois de parcours (45 min)',
    status: 'Prévu',
    notes: 'Séance payée en ligne (60 €)'
  },
  {
    id: 'demo-fit-8',
    store_id: 'lyon',
    event_kind: 'fitting',
    date: '2026-12-03',
    time_slot: '16:00',
    fitter: 'Camille',
    client: 'GIRARD NICOLAS',
    phone: '0623456789',
    email: 'n.girard69@exemple.fr',
    brand: 'Cobra',
    club_type: 'Fitting Série de fers (1h)',
    status: 'Converti en commande',
    notes: 'Commande Darkspeed validée'
  },
  {
    id: 'demo-fit-9',
    store_id: 'toulouse',
    event_kind: 'fitting',
    date: '2026-12-15',
    time_slot: '14:00',
    fitter: 'Julien',
    client: 'LACROIX MATHIEU',
    phone: '0681927364',
    email: 'm.lacroix31@exemple.fr',
    brand: 'Ping',
    club_type: 'Fitting Wedges & Petit jeu (45 min)',
    status: 'Prévu',
    notes: 'Test bounce S159'
  }
];

const DEMO_CONSIGNMENTS = [
  {
    id: 'demo-cons-1',
    store_id: 'bordeaux',
    date: '2026-11-20',
    status: 'En vitrine',
    client: 'LHERMITTE PATRICK',
    phone: '0619482736',
    email: 'p.lhermitte@exemple.fr',
    brand: 'Titleist',
    product: 'SÉRIE T150 4-PW PROJECT X 6.0',
    category: 'Club',
    condition: 'Excellent état',
    sale_price: 75000,
    commission_amount: 7500,
    client_payout: 67500,
    payout_method: 'Avoir magasin',
    notes: 'Grips Golf Pride MCC neufs',
    updated_by: 'Quentin'
  },
  {
    id: 'demo-cons-2',
    store_id: 'bordeaux',
    date: '2026-11-15',
    status: 'Vendu (à reverser)',
    client: 'DELACROIX HÉLÈNE',
    phone: '0682736455',
    email: 'helene.delacroix@exemple.fr',
    brand: 'Ping',
    product: 'DRIVER G425 MAX 10.5° ALTA CB 55 R',
    category: 'Club',
    condition: 'Très bon état',
    sale_price: 25000,
    commission_amount: 3800,
    client_payout: 21200,
    payout_method: 'Virement bancaire',
    notes: 'Vendu en caisse le 03/12',
    updated_by: 'Benjamin'
  },
  {
    id: 'demo-cons-3',
    store_id: 'paris',
    date: '2026-11-10',
    status: 'En vitrine',
    client: 'MOREL STÉPHANE',
    phone: '0655443322',
    email: 's.morel75@exemple.fr',
    brand: 'Scotty Cameron / Titleist',
    product: 'PUTTER PHANTOM X 5.5 34" AVEC HOUSSE',
    category: 'Club',
    condition: 'Comme neuf',
    sale_price: 34000,
    commission_amount: 5100,
    client_payout: 28900,
    payout_method: 'Avoir magasin',
    notes: 'Achat Phantom 7.5 neuf en parallèle',
    updated_by: 'Thomas'
  },
  {
    id: 'demo-cons-4',
    store_id: 'lyon',
    date: '2026-10-29',
    status: 'Reversé / Clôturé',
    client: 'CHEVALLIER ROMAIN',
    phone: '0610203040',
    email: 'r.chevallier@exemple.fr',
    brand: 'TaylorMade',
    product: 'SÉRIE STEALTH 5-PW KBS MAX MT85 R',
    category: 'Club',
    condition: 'Bon état',
    sale_price: 49000,
    commission_amount: 4900,
    client_payout: 44100,
    payout_method: 'Avoir magasin',
    notes: 'Avoir crédité sur commande Darkspeed',
    updated_by: 'Camille'
  }
];

const CONSIGNMENT_STATUSES = ['En vitrine', 'Vendu (à reverser)', 'Reversé / Clôturé', 'Restitué'];
const LOAN_STATUSES = ['Prêté en cours', 'En retard', 'Restitué'];
const TRANSFER_STATUSES = ['Demandé', 'Expédié', 'Reçu en magasin', 'Annulé'];

const DEMO_LOANS = [
  {
    id: 'demo-loan-1',
    store_id: 'bordeaux',
    date_out: '2026-12-01',
    date_due: '2026-12-05',
    status: 'Prêté en cours',
    client: 'MOREAU JULIEN',
    phone: '0622849103',
    brand: 'Ping',
    product: 'DRIVER PING G430 MAX 10K 10.5° TOUR 2.0 CHROME R',
    deposit_note: 'Empreinte CB 500 €',
    notes: 'Test parcours Golf du Médoc',
    updated_by: 'Quentin'
  },
  {
    id: 'demo-loan-2',
    store_id: 'bordeaux',
    date_out: '2026-12-07',
    date_due: '2026-12-13',
    status: 'Prêté en cours',
    client: 'VALLET CLAIRE',
    phone: '0677120944',
    brand: 'TaylorMade',
    product: 'BOIS 3 QI10 MAX 16° VENTUS TR BLUE 5R',
    deposit_note: 'Pièce identité vérifiée',
    notes: '',
    updated_by: 'Benjamin'
  },
  {
    id: 'demo-loan-3',
    store_id: 'toulouse',
    date_out: '2026-12-06',
    date_due: '2026-12-12',
    status: 'Prêté en cours',
    client: 'LACROIX MATHIEU',
    phone: '0681927364',
    brand: 'Titleist',
    product: 'DRIVER GT3 9° TENSEI 1K BLACK 65 S',
    deposit_note: 'Empreinte CB 600 €',
    notes: 'Compétition dimanche à Palmola',
    updated_by: 'Julien'
  },
  {
    id: 'demo-loan-4',
    store_id: 'cannes',
    date_out: '2026-11-28',
    date_due: '2026-12-02',
    status: 'Restitué',
    client: 'ROSSI ALESSANDRO',
    phone: '0678901234',
    brand: 'Callaway',
    product: 'PUTTER ODYSSEY AI-ONE JAILBIRD MINI 34"',
    deposit_note: 'Client fidèle',
    notes: 'Restitué en parfait état',
    updated_by: 'Alexandre'
  }
];

const DEMO_TRANSFERS = [
  {
    id: 'demo-trf-1',
    date: '2026-12-06',
    from_store_id: 'lyon',
    to_store_id: 'bordeaux',
    status: 'Expédié',
    client: 'DUFOUR MARC',
    phone: '0614253647',
    brand: 'Titleist',
    product: 'WEDGE VOKEY SM10 56.10S TOUR CHROME',
    tracking_number: '6A489201442FR',
    notes: 'Besoin client avant samedi',
    updated_by: 'Camille'
  },
  {
    id: 'demo-trf-2',
    date: '2026-12-08',
    from_store_id: 'paris',
    to_store_id: 'bordeaux',
    status: 'Demandé',
    client: 'STOCK MAGASIN',
    phone: '',
    brand: 'FootJoy',
    product: 'CHAUSSURES PRO/SLX BLANC/MARINE T.43',
    tracking_number: '',
    notes: 'Réassort vitrine Bordeaux',
    updated_by: 'Quentin'
  },
  {
    id: 'demo-trf-3',
    date: '2026-12-05',
    from_store_id: 'bordeaux',
    to_store_id: 'graves-sauternais',
    status: 'Reçu en magasin',
    client: 'LARTIGUE HENRI',
    phone: '0641526374',
    brand: 'Bushnell',
    product: 'TÉLÉMÈTRE TOUR V6 SHIFT',
    tracking_number: 'Navette interne',
    notes: 'Remis au ProShop Graves',
    updated_by: 'Nicolas'
  }
];

function formatEur(cents) {
  const val = (Number(cents) || 0) / 100;
  return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(val);
}

function toCents(eurStr) {
  const normalized = String(eurStr || '0').replace(',', '.').trim();
  const parsed = parseFloat(normalized);
  if (Number.isNaN(parsed) || parsed < 0) return 0;
  return Math.round(parsed * 100);
}

// ============================================================================
// COMPOSANT PRINCIPAL
// ============================================================================
export default function App() {
  // Authentification & Profil
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [stores, setStores] = useState([]);
  const [selectedStoreId, setSelectedStoreId] = useState('ALL');
  const [isDemoMode, setIsDemoMode] = useState(false);

  // Formulaire de connexion
  const [loginEmail, setLoginEmail] = useState('bordeaux@usgolf.fr');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [sbUrlInput, setSbUrlInput] = useState(() => getSavedSupabaseConfig().url);
  const [sbAnonKeyInput, setSbAnonKeyInput] = useState(() => getSavedSupabaseConfig().anonKey);
  const [showSbConfig, setShowSbConfig] = useState(() => !getSavedSupabaseConfig().anonKey);
  const [pinVerifiedStoreId, setPinVerifiedStoreId] = useState('');

  // Données métier
  const [orders, setOrders] = useState([]);
  const [fittings, setFittings] = useState([]);
  const [consignments, setConsignments] = useState([]);
  const [loans, setLoans] = useState([]);
  const [transfers, setTransfers] = useState([]);
  const [loadingData, setLoadingData] = useState(false);
  const [dbError, setDbError] = useState('');

  // Navigation & Filtres
  const [activeTab, setActiveTab] = useState('orders');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('Actifs');
  const [kindFilter, setKindFilter] = useState('Tous');
  const [categoryFilter, setCategoryFilter] = useState('Toutes');
  const [collaboratorFilter, setCollaboratorFilter] = useState('Tous');
  const [annualYearFilter, setAnnualYearFilter] = useState(() => String(new Date().getFullYear()));
  const [annualStatusFilter, setAnnualStatusFilter] = useState('Tous');
  const [annualSearch, setAnnualSearch] = useState('');

  // Fournisseurs personnalisés
  const [customSuppliers, setCustomSuppliers] = useState(() => {
    try {
      const saved = localStorage.getItem('usgolf_custom_suppliers');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [supplierEmails, setSupplierEmails] = useState(() => {
    try {
      const saved = localStorage.getItem('usgolf_supplier_emails');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });
  const [isAddingSupplier, setIsAddingSupplier] = useState(false);
  const [newSupplierInput, setNewSupplierInput] = useState('');
  const [supplierEmailModal, setSupplierEmailModal] = useState(null);

  // Calendrier & Liste Fittings
  const [fittingViewMode, setFittingViewMode] = useState('calendar');
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [fittingKindFilter, setFittingKindFilter] = useState('Tous');
  const [storeFittingPolicies, setStoreFittingPolicies] = useState(() => {
    try {
      const saved = localStorage.getItem('usgolf_store_fitting_policies');
      return saved ? { ...DEFAULT_STORE_FITTING_POLICIES, ...JSON.parse(saved) } : DEFAULT_STORE_FITTING_POLICIES;
    } catch {
      return DEFAULT_STORE_FITTING_POLICIES;
    }
  });
  const [showFittingPricingModal, setShowFittingPricingModal] = useState(false);

  // Page publique de réservation en ligne (remplacement Acuity)
  const [isPublicBookingView, setIsPublicBookingView] = useState(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      return params.get('booking') === '1' || window.location.hash === '#booking';
    } catch {
      return false;
    }
  });
  const [showBookingShareModal, setShowBookingShareModal] = useState(false);
  const [publicBookingsCache, setPublicBookingsCache] = useState([]);
  const [loadingPublicSlots, setLoadingPublicSlots] = useState(false);
  const [publicBookingConfirmed, setPublicBookingConfirmed] = useState(null);
  const [publicForm, setPublicForm] = useState(() => {
    let defaultStore = 'bordeaux';
    try {
      const stParam = new URLSearchParams(window.location.search).get('store');
      if (stParam && DEMO_STORES.some((s) => s.id === stParam)) defaultStore = stParam;
    } catch {
      // Ignorer
    }
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    return {
      store_id: defaultStore,
      club_type: FITTING_TYPES[1],
      brand: 'Ping',
      date: tomorrow,
      time_slot: '',
      client: '',
      phone: '',
      email: '',
      notes: ''
    };
  });

  // Mails clients & HubSpot
  const [clientSearch, setClientSearch] = useState('');
  const [onlyWithEmail, setOnlyWithEmail] = useState(false);
  const [hubspotWebhookUrl, setHubspotWebhookUrl] = useState(
    () => localStorage.getItem('usgolf_hubspot_webhook') || ''
  );
  const [syncingHubspot, setSyncingHubspot] = useState(false);

  // Dépôt-vente
  const [consignmentSearch, setConsignmentSearch] = useState('');
  const [consignmentStatusFilter, setConsignmentStatusFilter] = useState('Tous');
  const [editingConsignment, setEditingConsignment] = useState(null);
  const [isNewConsignment, setIsNewConsignment] = useState(false);

  // Prêts matériel, Transferts inter-magasins & Impression PDF
  const [loanSearch, setLoanSearch] = useState('');
  const [loanStatusFilter, setLoanStatusFilter] = useState('Tous');
  const [editingLoan, setEditingLoan] = useState(null);
  const [isNewLoan, setIsNewLoan] = useState(false);

  const [transferSearch, setTransferSearch] = useState('');
  const [transferStatusFilter, setTransferStatusFilter] = useState('Tous');
  const [editingTransfer, setEditingTransfer] = useState(null);
  const [isNewTransfer, setIsNewTransfer] = useState(false);

  const [printDoc, setPrintDoc] = useState(null);

  // Modales / Tiroirs d'édition
  const [editingOrder, setEditingOrder] = useState(null);
  const [isNewOrder, setIsNewOrder] = useState(false);
  const [orderPinInput, setOrderPinInput] = useState('');
  const [editingFitting, setEditingFitting] = useState(null);
  const [isNewFitting, setIsNewFitting] = useState(false);
  const [toast, setToast] = useState(null);
  const [operatorName, setOperatorName] = useState(() => {
    try {
      return localStorage.getItem('usgolf_operator') || '';
    } catch {
      return '';
    }
  });

  // Auto-démarrage Mode Démo si paramètre ?demo=director ou ?demo=<storeId> dans l'URL
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const demoParam = params.get('demo');
      if (demoParam && !session && !profile) {
        if (demoParam === 'director') {
          startDemoMode('director', 'ALL');
        } else {
          const matchedStore = DEMO_STORES.find((s) => s.id === demoParam);
          startDemoMode('store', matchedStore ? matchedStore.id : 'bordeaux');
        }
      }
    } catch {
      // Ignorer
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const notify = useCallback((message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3600);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('usgolf_operator', operatorName);
    } catch {
      // Ignorer si le stockage local est indisponible
    }
  }, [operatorName]);

  const availableSuppliers = useMemo(() => {
    const merged = [...DEFAULT_SUPPLIERS, ...customSuppliers];
    return Array.from(new Set(merged));
  }, [customSuppliers]);

  // Liste des collaborateurs connus dans le magasin
  const knownCollaborators = useMemo(() => {
    const set = new Set();
    if (operatorName.trim()) set.add(operatorName.trim());
    orders.forEach((o) => {
      if (o.updated_by && o.updated_by.trim()) set.add(o.updated_by.trim());
    });
    fittings.forEach((f) => {
      if (f.fitter && f.fitter.trim()) set.add(f.fitter.trim());
    });
    consignments.forEach((c) => {
      if (c.updated_by && c.updated_by.trim()) set.add(c.updated_by.trim());
    });
    loans.forEach((l) => {
      if (l.updated_by && l.updated_by.trim()) set.add(l.updated_by.trim());
    });
    transfers.forEach((t) => {
      if (t.updated_by && t.updated_by.trim()) set.add(t.updated_by.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [operatorName, orders, fittings, consignments, loans, transfers]);

  // ============================================================================
  // CHARGEMENT DES DONNÉES (SUPABASE FREE OU MODE DÉMO)
  // ============================================================================
  const loadPublicAvailability = useCallback(async () => {
    setLoadingPublicSlots(true);
    try {
      const { url, anonKey } = getSavedSupabaseConfig();
      if (url && anonKey) {
        const res = await fetch(`${url}/rest/v1/fittings?select=id,store_id,date,time_slot,status,event_kind`, {
          headers: {
            apikey: anonKey,
            Authorization: `Bearer ${anonKey}`
          }
        });
        if (res.ok) {
          const rows = await res.json();
          if (Array.isArray(rows)) {
            setPublicBookingsCache(rows);
            setLoadingPublicSlots(false);
            return;
          }
        }
      }
    } catch {
      // Fallback sur les données en mémoire / démo
    }
    setPublicBookingsCache(fittings.length > 0 ? fittings : DEMO_FITTINGS);
    setLoadingPublicSlots(false);
  }, [fittings]);

  useEffect(() => {
    if (isPublicBookingView) {
      loadPublicAvailability();
    }
  }, [isPublicBookingView, loadPublicAvailability]);

  const publicAvailableSlots = useMemo(() => {
    const allBookings = [...fittings, ...publicBookingsCache];
    const dayBookings = allBookings.filter(
      (b) =>
        b.store_id === publicForm.store_id &&
        b.date === publicForm.date &&
        b.status !== 'Annulé'
    );
    const hasFullDayDemo = dayBookings.some(
      (b) => b.event_kind === 'demonstration' && (b.time_slot || '').includes('-')
    );
    return FITTING_SLOTS.map((slot) => {
      const taken = hasFullDayDemo || dayBookings.some((b) => (b.time_slot || '').trim() === slot);
      return { slot, available: !taken };
    });
  }, [fittings, publicBookingsCache, publicForm.store_id, publicForm.date]);

  const handlePublicBookingSubmit = async (e) => {
    e.preventDefault();
    if (!publicForm.time_slot) {
      notify('Veuillez sélectionner un créneau horaire disponible.', 'error');
      return;
    }
    if (!publicForm.client.trim() || !publicForm.phone.trim()) {
      notify('Veuillez renseigner votre nom et votre numéro de téléphone.', 'error');
      return;
    }

    const activePolicy = storeFittingPolicies[publicForm.store_id] || {
      isPaid: false,
      priceEur: 0,
      deductible: true,
      paymentUrl: ''
    };
    const priceLabel = activePolicy.isPaid
      ? `Séance ${activePolicy.priceEur} €${activePolicy.deductible ? ' (déductible achat)' : ''} · ${
          activePolicy.paymentUrl ? 'Paiement en ligne Stripe' : 'Règlement en magasin'
        }`
      : 'Séance offerte';

    const payload = {
      store_id: publicForm.store_id,
      event_kind: 'fitting',
      date: publicForm.date,
      time_slot: publicForm.time_slot,
      fitter: 'Réservation Web',
      client: publicForm.client.trim().toUpperCase(),
      phone: publicForm.phone.trim(),
      email: publicForm.email.trim(),
      brand: publicForm.brand || 'Ping',
      club_type: publicForm.club_type,
      status: 'Prévu',
      notes: `[Réservation en ligne · ${priceLabel}]${publicForm.notes ? ` ${publicForm.notes}` : ''}`
    };

    const { url, anonKey } = getSavedSupabaseConfig();
    if (url && anonKey && !isDemoMode) {
      const { error } = await supabase.from('fittings').insert(payload);
      if (error) {
        notify(`Impossible d'enregistrer le créneau : ${error.message}`, 'error');
        return;
      }
    }

    const createdItem = {
      ...payload,
      id: `web-fit-${Date.now()}`,
      policy: activePolicy
    };
    setFittings((prev) => [createdItem, ...(prev.length > 0 ? prev : DEMO_FITTINGS)]);
    setPublicBookingsCache((prev) => [createdItem, ...prev]);
    setPublicBookingConfirmed(createdItem);

    // Pousser automatiquement le nouveau contact Fitting vers HubSpot si un webhook est configuré
    if (hubspotWebhookUrl.trim()) {
      try {
        const stName = (stores.length > 0 ? stores : DEMO_STORES).find((s) => s.id === payload.store_id)?.name || payload.store_id;
        fetch(hubspotWebhookUrl.trim(), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            source: 'us-golf-online-fitting-booking',
            timestamp: new Date().toISOString(),
            contact: {
              name: payload.client,
              email: payload.email,
              phone: payload.phone,
              storeName: stName,
              fittingDate: payload.date,
              fittingTime: payload.time_slot,
              fittingType: payload.club_type,
              brand: payload.brand
            }
          })
        }).catch(() => {});
      } catch {
        // Ignorer
      }
    }

    if (activePolicy.isPaid && activePolicy.paymentUrl) {
      try {
        const urlObj = new URL(activePolicy.paymentUrl);
        if (publicForm.email.trim()) {
          urlObj.searchParams.set('prefilled_email', publicForm.email.trim());
        }
        window.open(urlObj.toString(), '_blank', 'noopener,noreferrer');
      } catch {
        // Lien non standard ignoré
      }
    }
  };

  const startDemoMode = (role = 'director', storeId = 'bordeaux') => {
    setIsDemoMode(true);
    setStores(DEMO_STORES);
    setOrders(DEMO_ORDERS);
    setFittings(DEMO_FITTINGS);
    setConsignments(DEMO_CONSIGNMENTS);
    setLoans(DEMO_LOANS);
    setTransfers(DEMO_TRANSFERS);
    setDbError('');
    if (role === 'director') {
      setProfile({ id: 'demo-dir', role: 'director', store_id: null, full_name: 'Direction Réseau' });
      setSelectedStoreId('ALL');
      setSession({ user: { email: 'direction@usgolf.fr' } });
    } else {
      const storeObj = DEMO_STORES.find((s) => s.id === storeId) || DEMO_STORES[0];
      setProfile({ id: 'demo-store', role: 'store', store_id: storeObj.id, full_name: `Équipe ${storeObj.city}` });
      setSelectedStoreId(storeObj.id);
      setSession({ user: { email: `${storeObj.id}@usgolf.fr` } });
    }
    notify('Mode Démo activé — toutes les données sont interactives.');
  };

  const refreshBusinessData = useCallback(async () => {
    if (isDemoMode) {
      notify('Données démo à jour.');
      return;
    }
    setLoadingData(true);
    setDbError('');
    try {
      const [ordersRes, fittingsRes, consRes, loansRes, trfRes] = await Promise.all([
        supabase.from('orders').select('*').order('created_at', { ascending: false }),
        supabase.from('fittings').select('*').order('date', { ascending: true }),
        supabase.from('consignments').select('*').order('created_at', { ascending: false }),
        supabase.from('loans').select('*').order('created_at', { ascending: false }),
        supabase.from('transfers').select('*').order('created_at', { ascending: false })
      ]);

      if (ordersRes.error || fittingsRes.error) {
        setDbError(ordersRes.error?.message || fittingsRes.error?.message || 'Erreur de lecture Supabase');
      } else {
        setOrders(Array.isArray(ordersRes.data) ? ordersRes.data : []);
        setFittings(Array.isArray(fittingsRes.data) ? fittingsRes.data : []);
      }

      setConsignments(!consRes.error && Array.isArray(consRes.data) ? consRes.data : []);
      setLoans(!loansRes.error && Array.isArray(loansRes.data) ? loansRes.data : []);
      setTransfers(!trfRes.error && Array.isArray(trfRes.data) ? trfRes.data : []);
    } catch (err) {
      setDbError(err?.message || 'Erreur réseau lors de la synchronisation.');
    } finally {
      setLoadingData(false);
    }
  }, [isDemoMode, notify]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError('');
    setAuthLoading(true);
    try {
      localStorage.setItem('usgolf_sb_url', sbUrlInput.trim());
      localStorage.setItem('usgolf_sb_anon_key', sbAnonKeyInput.trim());
    } catch {
      // Ignorer si le stockage local est indisponible
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email: loginEmail,
      password: loginPassword
    });
    if (error || !data?.session) {
      setLoginError(error?.message || 'Échec de connexion.');
      setAuthLoading(false);
      return;
    }

    const userId = data.session.user.id;
    const [profRes, storesRes] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', userId).single(),
      supabase.from('stores').select('*').order('name', { ascending: true })
    ]);

    if (profRes.error || !profRes.data) {
      setLoginError(
        `Connexion Auth réussie (ID ${userId}), mais aucune ligne correspondante dans la table "profiles" (${profRes.error?.message || 'profil introuvable'}).`
      );
      setAuthLoading(false);
      return;
    }

    setIsDemoMode(false);
    setSession(data.session);
    setProfile(profRes.data);
    setStores(Array.isArray(storesRes.data) && storesRes.data.length > 0 ? storesRes.data : DEMO_STORES);
    setSelectedStoreId(profRes.data.role === 'director' ? 'ALL' : profRes.data.store_id);
    setAuthLoading(false);
    await refreshBusinessData();
  };

  const handleLogout = async () => {
    if (!isDemoMode) {
      await supabase.auth.signOut();
    }
    setIsDemoMode(false);
    setSession(null);
    setProfile(null);
    setOrders([]);
    setFittings([]);
    setConsignments([]);
    setLoans([]);
    setTransfers([]);
    setStores([]);
  };

  // ============================================================================
  // CALCULS DÉRIVÉS (KPIs, FILTRES, RELANCES, DIRECTION, CLIENTS, ANNUEL)
  // ============================================================================
  const activeStoreObject = useMemo(() => {
    const id = profile?.role === 'director' ? selectedStoreId : profile?.store_id;
    return stores.find((s) => s.id === id) || null;
  }, [stores, profile, selectedStoreId]);

  const scopedOrders = useMemo(() => {
    if (!profile) return [];
    if (profile.role === 'director') {
      if (selectedStoreId === 'ALL') return orders;
      return orders.filter((o) => o.store_id === selectedStoreId);
    }
    return orders.filter((o) => o.store_id === profile.store_id);
  }, [orders, profile, selectedStoreId]);

  const scopedFittings = useMemo(() => {
    if (!profile) return [];
    if (profile.role === 'director') {
      if (selectedStoreId === 'ALL') return fittings;
      return fittings.filter((f) => f.store_id === selectedStoreId);
    }
    return fittings.filter((f) => f.store_id === profile.store_id);
  }, [fittings, profile, selectedStoreId]);

  const kpis = useMemo(() => {
    let totalCents = 0;
    let depositCents = 0;
    let activeCount = 0;
    let receivedUnpaidCents = 0;

    scopedOrders.forEach((o) => {
      if (o.status === 'Annulée') return;
      const tot = Number(o.total) || 0;
      const dep = Number(o.deposit) || 0;
      const due = Math.max(0, tot - dep);
      if (o.kind !== 'Devis client') {
        totalCents += tot;
        depositCents += dep;
      }
      if (o.status !== 'Remise au client') {
        activeCount += 1;
      }
      if ((o.status === 'Reçue' || o.status === 'Client prévenu') && due > 0) {
        receivedUnpaidCents += due;
      }
    });

    return {
      totalCents,
      depositCents,
      remainingCents: Math.max(0, totalCents - depositCents),
      activeCount,
      receivedUnpaidCents
    };
  }, [scopedOrders]);

  const filteredOrders = useMemo(() => {
    return scopedOrders.filter((o) => {
      if (statusFilter === 'Actifs' && (o.status === 'Remise au client' || o.status === 'Annulée')) {
        return false;
      }
      if (statusFilter !== 'Tous' && statusFilter !== 'Actifs' && o.status !== statusFilter) {
        return false;
      }
      if (kindFilter !== 'Tous' && o.kind !== kindFilter) return false;
      if (categoryFilter !== 'Toutes' && o.category !== categoryFilter) return false;
      if (collaboratorFilter !== 'Tous' && (o.updated_by || '').trim() !== collaboratorFilter) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          (o.client || '').toLowerCase().includes(q) ||
          (o.product || '').toLowerCase().includes(q) ||
          (o.supplier || '').toLowerCase().includes(q) ||
          (o.phone || '').toLowerCase().includes(q) ||
          (o.updated_by || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [scopedOrders, statusFilter, kindFilter, categoryFilter, collaboratorFilter, searchQuery]);

  const availableYears = useMemo(() => {
    const years = new Set([String(new Date().getFullYear())]);
    scopedOrders.forEach((o) => {
      if (o.date && o.date.length >= 4) years.add(o.date.slice(0, 4));
    });
    return Array.from(years).sort((a, b) => b.localeCompare(a));
  }, [scopedOrders]);

  const annualSummary = useMemo(() => {
    const yearOrders = scopedOrders.filter(
      (o) => (o.date || '').startsWith(annualYearFilter) && o.status !== 'Annulée'
    );
    const billableOrders = yearOrders.filter((o) => o.kind !== 'Devis client');

    let totalRevenueCents = 0;
    let closedRevenueCents = 0;
    let collectedCents = 0;
    let closedCount = 0;
    let activeCount = 0;

    const monthsLabels = ['Janv.', 'Févr.', 'Mars', 'Avr.', 'Mai', 'Juin', 'Juil.', 'Août', 'Sept.', 'Oct.', 'Nov.', 'Déc.'];
    const byMonth = monthsLabels.map((month) => ({ month, revenueCents: 0, count: 0 }));
    const collabMap = new Map();

    yearOrders.forEach((o) => {
      const tot = Number(o.total) || 0;
      const dep = Number(o.deposit) || 0;
      const isClosed = o.status === 'Remise au client';
      const isBillable = o.kind !== 'Devis client';

      if (isClosed) closedCount += 1;
      else activeCount += 1;

      if (isBillable) {
        totalRevenueCents += tot;
        collectedCents += isClosed ? tot : dep;
        if (isClosed) closedRevenueCents += tot;
      }

      const monthIdx = parseInt((o.date || '').slice(5, 7), 10) - 1;
      if (monthIdx >= 0 && monthIdx < 12) {
        byMonth[monthIdx].count += 1;
        if (isBillable) byMonth[monthIdx].revenueCents += tot;
      }

      const colName = (o.updated_by || 'Équipe').trim() || 'Équipe';
      const existingCol = collabMap.get(colName) || {
        name: colName,
        totalCount: 0,
        closedCount: 0,
        revenueCents: 0
      };
      existingCol.totalCount += 1;
      if (isClosed) existingCol.closedCount += 1;
      if (isBillable) existingCol.revenueCents += tot;
      collabMap.set(colName, existingCol);
    });

    const filteredList = yearOrders.filter((o) => {
      if (annualStatusFilter === 'Clôturés' && o.status !== 'Remise au client') return false;
      if (annualStatusFilter === 'En cours' && o.status === 'Remise au client') return false;
      if (annualSearch.trim()) {
        const q = annualSearch.toLowerCase();
        return (
          (o.client || '').toLowerCase().includes(q) ||
          (o.product || '').toLowerCase().includes(q) ||
          (o.supplier || '').toLowerCase().includes(q) ||
          (o.updated_by || '').toLowerCase().includes(q)
        );
      }
      return true;
    });

    return {
      totalRevenueCents,
      closedRevenueCents,
      collectedCents,
      totalCount: yearOrders.length,
      closedCount,
      activeCount,
      averageBasketCents: billableOrders.length > 0 ? Math.round(totalRevenueCents / billableOrders.length) : 0,
      byMonth,
      byCollaborator: Array.from(collabMap.values()).sort((a, b) => b.revenueCents - a.revenueCents),
      filteredList
    };
  }, [scopedOrders, annualYearFilter, annualStatusFilter, annualSearch]);

  const relancesList = useMemo(() => {
    return scopedOrders.filter(
      (o) =>
        (o.status === 'Reçue' || o.status === 'Client prévenu') &&
        (o.client || '').toUpperCase() !== 'STOCK MAGASIN'
    );
  }, [scopedOrders]);

  const scopedConsignments = useMemo(() => {
    if (!profile) return [];
    if (profile.role === 'director') {
      if (selectedStoreId === 'ALL') return consignments;
      return consignments.filter((c) => c.store_id === selectedStoreId);
    }
    return consignments.filter((c) => c.store_id === profile.store_id);
  }, [consignments, profile, selectedStoreId]);

  const clientDirectory = useMemo(() => {
    const map = new Map();
    scopedOrders.forEach((o) => {
      const name = (o.client || '').trim().toUpperCase();
      if (!name || name === 'STOCK MAGASIN') return;
      const stName = stores.find((s) => s.id === o.store_id)?.name || o.store_id;
      const existing = map.get(name) || {
        name,
        email: '',
        phone: '',
        storeName: stName,
        ordersCount: 0,
        fittingsCount: 0,
        consignmentsCount: 0,
        totalSpentCents: 0
      };
      if (o.email && !existing.email) existing.email = o.email.trim();
      if (o.phone && !existing.phone) existing.phone = o.phone.trim();
      existing.ordersCount += 1;
      if (o.status !== 'Annulée' && o.kind !== 'Devis client') {
        existing.totalSpentCents += Number(o.total) || 0;
      }
      map.set(name, existing);
    });

    scopedFittings.forEach((f) => {
      if (f.event_kind === 'demonstration') return;
      const name = (f.client || '').trim().toUpperCase();
      if (!name) return;
      const stName = stores.find((s) => s.id === f.store_id)?.name || f.store_id;
      const existing = map.get(name) || {
        name,
        email: '',
        phone: '',
        storeName: stName,
        ordersCount: 0,
        fittingsCount: 0,
        consignmentsCount: 0,
        totalSpentCents: 0
      };
      if (f.email && !existing.email) existing.email = f.email.trim();
      if (f.phone && !existing.phone) existing.phone = f.phone.trim();
      existing.fittingsCount += 1;
      map.set(name, existing);
    });

    scopedConsignments.forEach((c) => {
      const name = (c.client || '').trim().toUpperCase();
      if (!name) return;
      const stName = stores.find((s) => s.id === c.store_id)?.name || c.store_id;
      const existing = map.get(name) || {
        name,
        email: '',
        phone: '',
        storeName: stName,
        ordersCount: 0,
        fittingsCount: 0,
        consignmentsCount: 0,
        totalSpentCents: 0
      };
      if (c.email && !existing.email) existing.email = c.email.trim();
      if (c.phone && !existing.phone) existing.phone = c.phone.trim();
      existing.consignmentsCount += 1;
      map.set(name, existing);
    });

    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [scopedOrders, scopedFittings, scopedConsignments, stores]);

  const filteredClients = useMemo(() => {
    return clientDirectory.filter((c) => {
      if (onlyWithEmail && !c.email) return false;
      if (clientSearch.trim()) {
        const q = clientSearch.toLowerCase();
        return (
          c.name.toLowerCase().includes(q) ||
          c.email.toLowerCase().includes(q) ||
          c.phone.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [clientDirectory, onlyWithEmail, clientSearch]);

  const storeStats = useMemo(() => {
    return stores.map((st) => {
      const stOrders = orders.filter(
        (o) => o.store_id === st.id && o.status !== 'Annulée' && o.kind !== 'Devis client'
      );
      const stFittings = fittings.filter((f) => f.store_id === st.id && f.event_kind !== 'demonstration');
      const totalCents = stOrders.reduce((acc, o) => acc + (Number(o.total) || 0), 0);
      const depositCents = stOrders.reduce((acc, o) => acc + (Number(o.deposit) || 0), 0);
      const remainingCents = Math.max(0, totalCents - depositCents);
      const activeOrders = stOrders.filter((o) => o.status !== 'Remise au client').length;
      const receivedUnpaidCents = stOrders
        .filter((o) => o.status === 'Reçue' || o.status === 'Client prévenu')
        .reduce((acc, o) => acc + Math.max(0, (Number(o.total) || 0) - (Number(o.deposit) || 0)), 0);
      const convertedFittings = stFittings.filter((f) => f.status === 'Converti en commande').length;
      const conversionRate = stFittings.length > 0 ? Math.round((convertedFittings / stFittings.length) * 100) : 0;

      return {
        ...st,
        totalCents,
        depositCents,
        remainingCents,
        activeOrders,
        receivedUnpaidCents,
        fittingsCount: stFittings.length,
        convertedFittings,
        conversionRate
      };
    });
  }, [stores, orders, fittings]);

  // ============================================================================
  // ACTIONS MÉTIER
  // ============================================================================
  const openCreateOrder = () => {
    const defaultStore =
      profile?.role === 'director'
        ? selectedStoreId !== 'ALL'
          ? selectedStoreId
          : 'bordeaux'
        : profile?.store_id;
    setIsNewOrder(true);
    setOrderPinInput('');
    setIsAddingSupplier(false);
    setEditingOrder({
      store_id: defaultStore,
      date: new Date().toISOString().slice(0, 10),
      kind: 'Commande',
      category: 'Club',
      supplier: 'Ping',
      client: '',
      phone: '',
      email: '',
      product: '',
      totalEur: '0',
      depositEur: '0',
      status: 'À commander',
      due: '',
      notes: '',
      updated_by: operatorName.trim() || '',
      items: [{ name: '', qty: 1, status: 'À commander', fit: { shaft: '', flex: '', length: '', grip: '' } }]
    });
  };

  const openEditOrder = (order) => {
    setIsNewOrder(false);
    setOrderPinInput('');
    setIsAddingSupplier(false);
    setEditingOrder({
      ...order,
      totalEur: ((Number(order.total) || 0) / 100).toFixed(2),
      depositEur: ((Number(order.deposit) || 0) / 100).toFixed(2),
      updated_by: order.updated_by || operatorName.trim() || '',
      items: Array.isArray(order.items) ? order.items : []
    });
  };

  const orderUnlockedByPin = useMemo(() => {
    if (!editingOrder) return false;
    if (profile?.role === 'director') return true;
    const st = stores.find((s) => s.id === editingOrder.store_id);
    if (!st) return false;
    return pinVerifiedStoreId === st.id || orderPinInput.trim() === st.pin_code;
  }, [editingOrder, profile, stores, pinVerifiedStoreId, orderPinInput]);

  const handleSaveOrder = async (e) => {
    e.preventDefault();
    if (!editingOrder?.client?.trim() || !editingOrder?.product?.trim()) {
      notify('Veuillez saisir le nom du client et le produit.', 'error');
      return;
    }
    const actor = (editingOrder.updated_by || operatorName || profile?.full_name || 'Équipe').trim();
    const payload = {
      store_id: editingOrder.store_id,
      date: editingOrder.date,
      kind: editingOrder.kind,
      category: editingOrder.category,
      supplier: editingOrder.supplier,
      client: editingOrder.client.trim().toUpperCase(),
      phone: editingOrder.phone || '',
      email: editingOrder.email || '',
      product: editingOrder.product.trim(),
      total: toCents(editingOrder.totalEur),
      deposit: toCents(editingOrder.depositEur),
      status: editingOrder.status,
      due: editingOrder.due || null,
      notes: editingOrder.notes || '',
      items: editingOrder.items || [],
      updated_by: actor
    };

    if (isDemoMode) {
      if (isNewOrder) {
        setOrders((prev) => [{ ...payload, id: `ord-${Date.now()}` }, ...prev]);
      } else {
        setOrders((prev) => prev.map((o) => (o.id === editingOrder.id ? { ...o, ...payload } : o)));
      }
      setEditingOrder(null);
      notify('Tâche enregistrée avec succès.');
      return;
    }

    if (isNewOrder) {
      const { error } = await supabase.from('orders').insert(payload);
      if (error) {
        notify(`Erreur Supabase : ${error.message}`, 'error');
        return;
      }
    } else {
      const { error } = await supabase.from('orders').update(payload).eq('id', editingOrder.id);
      if (error) {
        notify(`Erreur Supabase : ${error.message}`, 'error');
        return;
      }
    }

    setEditingOrder(null);
    await refreshBusinessData();
    notify('Tâche synchronisée dans Supabase.');
  };

  const openSupplierEmailDraft = (orderObj) => {
    const supplier = orderObj.supplier || 'Fournisseur';
    const storeName =
      stores.find((s) => s.id === orderObj.store_id)?.name || activeStoreObject?.name || 'US Golf France';
    const actor = (orderObj.updated_by || operatorName || profile?.full_name || 'Équipe US Golf').trim();
    const firstItem = Array.isArray(orderObj.items) && orderObj.items[0] ? orderObj.items[0] : null;
    const specConfig = CATEGORY_SPEC_CONFIG[orderObj.category] || CATEGORY_SPEC_CONFIG.Club;
    const specLines = firstItem?.fit
      ? specConfig
          .map((cfg) => (firstItem.fit[cfg.key] ? `- ${cfg.label} : ${firstItem.fit[cfg.key]}` : null))
          .filter(Boolean)
      : [];

    const isSav = orderObj.kind === 'SAV';
    const subject = `${isSav ? 'Demande SAV' : 'Commande'} ${storeName} — ${orderObj.product || 'Matériel'} (Réf. ${
      orderObj.client || 'Magasin'
    })`;
    const body = [
      `Bonjour l'équipe ${supplier},`,
      '',
      `Merci de bien vouloir enregistrer la ${isSav ? 'demande de SAV' : 'commande'} suivante pour notre magasin ${storeName} :`,
      '',
      `- Référence client : ${orderObj.client || 'STOCK MAGASIN'}`,
      `- Produit : ${orderObj.product || ''}`,
      `- Quantité : ${firstItem?.qty || 1}`,
      ...specLines,
      orderObj.notes ? `- Précisions : ${orderObj.notes}` : null,
      '',
      'Merci de nous confirmer la disponibilité ainsi que le délai estimé de livraison.',
      '',
      'Cordialement,',
      `${actor} — ${storeName}`
    ]
      .filter((line) => line !== null)
      .join('\n');

    setSupplierEmailModal({
      supplier,
      to: supplierEmails[supplier] || '',
      subject,
      body
    });
  };

  const handleAddCustomSupplier = () => {
    const clean = newSupplierInput.trim();
    if (!clean) return;
    const updated = Array.from(new Set([...customSuppliers, clean]));
    setCustomSuppliers(updated);
    localStorage.setItem('usgolf_custom_suppliers', JSON.stringify(updated));
    if (editingOrder) {
      setEditingOrder({ ...editingOrder, supplier: clean });
    }
    setNewSupplierInput('');
    setIsAddingSupplier(false);
    notify(`Fournisseur "${clean}" ajouté.`);
  };

  const handleQuickMarkNotified = async (order) => {
    const actor = operatorName.trim() || order.updated_by || profile?.full_name || 'Équipe';
    if (isDemoMode) {
      setOrders((prev) =>
        prev.map((o) => (o.id === order.id ? { ...o, status: 'Client prévenu', updated_by: actor } : o))
      );
      notify(`${order.client} marqué comme prévenu.`);
      return;
    }
    const { error } = await supabase
      .from('orders')
      .update({ status: 'Client prévenu', updated_by: actor })
      .eq('id', order.id);
    if (error) {
      notify(`Erreur Supabase : ${error.message}`, 'error');
      return;
    }
    await refreshBusinessData();
    notify(`${order.client} marqué comme prévenu.`);
  };

  const handleQuickSettleAndHandover = async (order) => {
    const actor = operatorName.trim() || order.updated_by || profile?.full_name || 'Équipe';
    if (isDemoMode) {
      setOrders((prev) =>
        prev.map((o) =>
          o.id === order.id ? { ...o, deposit: o.total, status: 'Remise au client', updated_by: actor } : o
        )
      );
      notify(`Dossier ${order.client} soldé et remis.`);
      return;
    }
    const { error } = await supabase
      .from('orders')
      .update({ deposit: order.total, status: 'Remise au client', updated_by: actor })
      .eq('id', order.id);
    if (error) {
      notify(`Erreur Supabase : ${error.message}`, 'error');
      return;
    }
    await refreshBusinessData();
    notify(`Dossier ${order.client} soldé et remis.`);
  };

  const openCreateFitting = (presetDate = '') => {
    const defaultStore =
      profile?.role === 'director'
        ? selectedStoreId !== 'ALL'
          ? selectedStoreId
          : 'bordeaux'
        : profile?.store_id;
    setIsNewFitting(true);
    setEditingFitting({
      store_id: defaultStore,
      event_kind: 'fitting',
      date: presetDate || new Date().toISOString().slice(0, 10),
      time_slot: '10:00',
      fitter: operatorName.trim() || '',
      client: '',
      phone: '',
      email: '',
      brand: 'Ping',
      club_type: 'Série de fers',
      status: 'Prévu',
      notes: ''
    });
  };

  const handleSaveFitting = async (e) => {
    e.preventDefault();
    if (!editingFitting?.client?.trim()) {
      notify('Le nom du client ou de la journée démo est obligatoire.', 'error');
      return;
    }
    const payload = {
      store_id: editingFitting.store_id,
      event_kind: editingFitting.event_kind,
      date: editingFitting.date,
      time_slot: editingFitting.time_slot || '',
      fitter: (editingFitting.fitter || operatorName || 'Équipe').trim(),
      client: editingFitting.client.trim().toUpperCase(),
      phone: editingFitting.phone || '',
      email: editingFitting.email || '',
      brand: editingFitting.brand || 'Ping',
      club_type: editingFitting.club_type || '',
      status: editingFitting.status,
      notes: editingFitting.notes || ''
    };

    if (isDemoMode) {
      if (isNewFitting) {
        setFittings((prev) => [{ ...payload, id: `fit-${Date.now()}` }, ...prev]);
      } else {
        setFittings((prev) => prev.map((f) => (f.id === editingFitting.id ? { ...f, ...payload } : f)));
      }
      setEditingFitting(null);
      notify('Rendez-vous fitting enregistré.');
      return;
    }

    if (isNewFitting) {
      const { error } = await supabase.from('fittings').insert(payload);
      if (error) {
        notify(`Erreur Supabase : ${error.message}`, 'error');
        return;
      }
    } else {
      const { error } = await supabase.from('fittings').update(payload).eq('id', editingFitting.id);
      if (error) {
        notify(`Erreur Supabase : ${error.message}`, 'error');
        return;
      }
    }
    setEditingFitting(null);
    await refreshBusinessData();
    notify('Rendez-vous fitting synchronisé.');
  };

  const handleConvertFittingToOrder = (fit) => {
    setEditingFitting(null);
    setIsNewOrder(true);
    setEditingOrder({
      store_id: fit.store_id,
      date: new Date().toISOString().slice(0, 10),
      kind: 'Commande',
      category: 'Club',
      supplier: fit.brand || 'Ping',
      client: fit.client,
      phone: fit.phone || '',
      email: fit.email || '',
      product: `${fit.club_type || 'Matériel'} ${fit.brand || ''} (Suite Fitting)`,
      totalEur: '0',
      depositEur: '0',
      status: 'À commander',
      due: '',
      notes: fit.notes || '',
      updated_by: fit.fitter || operatorName.trim() || '',
      items: [{ name: fit.club_type || '', qty: 1, status: 'À commander', fit: { shaft: '', flex: '', length: '', grip: '' } }]
    });
    setActiveTab('orders');
    notify('Pré-remplissage de la commande depuis le fitting.');
  };

  const filteredConsignments = useMemo(() => {
    return scopedConsignments.filter((c) => {
      if (consignmentStatusFilter !== 'Tous' && c.status !== consignmentStatusFilter) return false;
      if (consignmentSearch.trim()) {
        const q = consignmentSearch.toLowerCase();
        return (
          (c.client || '').toLowerCase().includes(q) ||
          (c.product || '').toLowerCase().includes(q) ||
          (c.brand || '').toLowerCase().includes(q) ||
          (c.phone || '').toLowerCase().includes(q) ||
          (c.updated_by || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [scopedConsignments, consignmentStatusFilter, consignmentSearch]);

  const consignmentKpis = useMemo(() => {
    let inShopCents = 0;
    let commissionEarnedCents = 0;
    let pendingPayoutCents = 0;
    let nbToPayout = 0;

    scopedConsignments.forEach((c) => {
      const split = computeConsignmentSplit(c.sale_price);
      if (c.status === 'En vitrine') {
        inShopCents += split.salePriceCents;
      } else if (c.status === 'Vendu (à reverser)') {
        commissionEarnedCents += split.commissionCents;
        pendingPayoutCents += split.clientPayoutCents;
        nbToPayout += 1;
      } else if (c.status === 'Reversé / Clôturé') {
        commissionEarnedCents += split.commissionCents;
      }
    });

    return { inShopCents, commissionEarnedCents, pendingPayoutCents, nbToPayout };
  }, [scopedConsignments]);

  const openCreateConsignment = () => {
    const defaultStore =
      profile?.role === 'director'
        ? selectedStoreId !== 'ALL'
          ? selectedStoreId
          : 'bordeaux'
        : profile?.store_id;
    setIsNewConsignment(true);
    setEditingConsignment({
      store_id: defaultStore,
      date: new Date().toISOString().slice(0, 10),
      status: 'En vitrine',
      client: '',
      phone: '',
      email: '',
      brand: 'Ping',
      product: '',
      category: 'Club',
      condition: 'Très bon état',
      salePriceEur: '',
      payout_method: 'Avoir magasin',
      notes: '',
      updated_by: operatorName.trim() || ''
    });
  };

  const openEditConsignment = (item) => {
    setIsNewConsignment(false);
    setEditingConsignment({
      ...item,
      salePriceEur: (Number(item.sale_price || 0) / 100).toFixed(2),
      updated_by: item.updated_by || operatorName.trim() || ''
    });
  };

  const handleSaveConsignment = async (e) => {
    e.preventDefault();
    if (!editingConsignment?.client?.trim() || !editingConsignment?.product?.trim()) {
      notify('Le nom du déposant et le matériel sont obligatoires.', 'error');
      return;
    }
    const split = computeConsignmentSplit(toCents(editingConsignment.salePriceEur));
    const actor = (editingConsignment.updated_by || operatorName || profile?.full_name || 'Équipe').trim();
    const payload = {
      store_id: editingConsignment.store_id,
      date: editingConsignment.date,
      status: editingConsignment.status,
      client: editingConsignment.client.trim().toUpperCase(),
      phone: editingConsignment.phone || '',
      email: editingConsignment.email || '',
      brand: editingConsignment.brand || 'Ping',
      product: editingConsignment.product.trim(),
      category: editingConsignment.category || 'Club',
      condition: editingConsignment.condition || 'Très bon état',
      sale_price: split.salePriceCents,
      commission_amount: split.commissionCents,
      client_payout: split.clientPayoutCents,
      payout_method: editingConsignment.payout_method || 'Avoir magasin',
      notes: editingConsignment.notes || '',
      updated_by: actor
    };

    if (isDemoMode) {
      if (isNewConsignment) {
        setConsignments((prev) => [{ ...payload, id: `cons-${Date.now()}` }, ...prev]);
      } else {
        setConsignments((prev) =>
          prev.map((c) => (c.id === editingConsignment.id ? { ...payload, id: editingConsignment.id } : c))
        );
      }
      setEditingConsignment(null);
      notify('Dépôt-vente enregistré.');
      return;
    }

    if (isNewConsignment) {
      const { error } = await supabase.from('consignments').insert(payload);
      if (error) {
        notify(`Erreur Supabase : ${error.message}`, 'error');
        return;
      }
    } else {
      const { error } = await supabase.from('consignments').update(payload).eq('id', editingConsignment.id);
      if (error) {
        notify(`Erreur Supabase : ${error.message}`, 'error');
        return;
      }
    }
    setEditingConsignment(null);
    await refreshBusinessData();
    notify('Dépôt-vente synchronisé.');
  };

  const handleMarkConsignmentPaidOut = async (id) => {
    const actor = operatorName.trim() || profile?.full_name || 'Équipe';
    if (isDemoMode) {
      setConsignments((prev) =>
        prev.map((c) => (c.id === id ? { ...c, status: 'Reversé / Clôturé', updated_by: actor } : c))
      );
      notify('Reversement client clôturé.');
      return;
    }
    const { error } = await supabase
      .from('consignments')
      .update({ status: 'Reversé / Clôturé', updated_by: actor })
      .eq('id', id);
    if (error) {
      notify(`Erreur Supabase : ${error.message}`, 'error');
      return;
    }
    await refreshBusinessData();
    notify('Reversement client clôturé.');
  };

  const scopedLoans = useMemo(() => {
    const todayIso = new Date().toISOString().slice(0, 10);
    const list = !profile
      ? []
      : profile.role === 'director' && selectedStoreId === 'ALL'
      ? loans
      : loans.filter((l) => l.store_id === (profile.role === 'director' ? selectedStoreId : profile.store_id));

    return list.map((l) => {
      const isOverdue = l.status !== 'Restitué' && l.date_due && l.date_due < todayIso;
      return {
        ...l,
        computedStatus: isOverdue ? 'En retard' : l.status,
        isOverdue
      };
    });
  }, [loans, profile, selectedStoreId]);

  const filteredLoans = useMemo(() => {
    return scopedLoans.filter((l) => {
      if (loanStatusFilter !== 'Tous' && l.computedStatus !== loanStatusFilter) return false;
      if (loanSearch.trim()) {
        const q = loanSearch.toLowerCase();
        return (
          (l.client || '').toLowerCase().includes(q) ||
          (l.product || '').toLowerCase().includes(q) ||
          (l.brand || '').toLowerCase().includes(q) ||
          (l.phone || '').toLowerCase().includes(q) ||
          (l.updated_by || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [scopedLoans, loanStatusFilter, loanSearch]);

  const activeLoansCount = useMemo(
    () => scopedLoans.filter((l) => l.computedStatus !== 'Restitué').length,
    [scopedLoans]
  );

  const overdueLoansCount = useMemo(
    () => scopedLoans.filter((l) => l.isOverdue).length,
    [scopedLoans]
  );

  const openCreateLoan = () => {
    const defaultStore =
      profile?.role === 'director'
        ? selectedStoreId !== 'ALL'
          ? selectedStoreId
          : 'bordeaux'
        : profile?.store_id;
    const inFourDays = new Date(Date.now() + 4 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    setIsNewLoan(true);
    setEditingLoan({
      store_id: defaultStore,
      date_out: new Date().toISOString().slice(0, 10),
      date_due: inFourDays,
      status: 'Prêté en cours',
      client: '',
      phone: '',
      brand: 'Ping',
      product: '',
      deposit_note: '',
      notes: '',
      updated_by: operatorName.trim() || ''
    });
  };

  const handleSaveLoan = async (e) => {
    e.preventDefault();
    if (!editingLoan?.client?.trim() || !editingLoan?.product?.trim()) {
      notify('Le nom du client et le matériel prêté sont obligatoires.', 'error');
      return;
    }
    const actor = (editingLoan.updated_by || operatorName || profile?.full_name || 'Équipe').trim();
    const payload = {
      store_id: editingLoan.store_id,
      date_out: editingLoan.date_out,
      date_due: editingLoan.date_due,
      status: editingLoan.status,
      client: editingLoan.client.trim().toUpperCase(),
      phone: editingLoan.phone || '',
      brand: editingLoan.brand || 'Ping',
      product: editingLoan.product.trim(),
      deposit_note: editingLoan.deposit_note || '',
      notes: editingLoan.notes || '',
      updated_by: actor
    };

    if (isDemoMode) {
      if (isNewLoan) {
        setLoans((prev) => [{ ...payload, id: `loan-${Date.now()}` }, ...prev]);
      } else {
        setLoans((prev) => prev.map((l) => (l.id === editingLoan.id ? { ...payload, id: editingLoan.id } : l)));
      }
      setEditingLoan(null);
      notify('Prêt de matériel enregistré.');
      return;
    }

    if (isNewLoan) {
      const { error } = await supabase.from('loans').insert(payload);
      if (error) {
        notify(`Erreur Supabase : ${error.message}`, 'error');
        return;
      }
    } else {
      const { error } = await supabase.from('loans').update(payload).eq('id', editingLoan.id);
      if (error) {
        notify(`Erreur Supabase : ${error.message}`, 'error');
        return;
      }
    }
    setEditingLoan(null);
    await refreshBusinessData();
    notify('Prêt de matériel synchronisé.');
  };

  const handleMarkLoanReturned = async (loanId) => {
    const actor = operatorName.trim() || profile?.full_name || 'Équipe';
    if (isDemoMode) {
      setLoans((prev) =>
        prev.map((l) => (l.id === loanId ? { ...l, status: 'Restitué', updated_by: actor } : l))
      );
      notify('Matériel de prêt marqué comme restitué en magasin.');
      return;
    }
    const { error } = await supabase
      .from('loans')
      .update({ status: 'Restitué', updated_by: actor })
      .eq('id', loanId);
    if (error) {
      notify(`Erreur Supabase : ${error.message}`, 'error');
      return;
    }
    await refreshBusinessData();
    notify('Matériel de prêt restitué.');
  };

  const scopedTransfers = useMemo(() => {
    if (!profile) return [];
    if (profile.role === 'director') {
      if (selectedStoreId === 'ALL') return transfers;
      return transfers.filter((t) => t.from_store_id === selectedStoreId || t.to_store_id === selectedStoreId);
    }
    return transfers.filter((t) => t.from_store_id === profile.store_id || t.to_store_id === profile.store_id);
  }, [transfers, profile, selectedStoreId]);

  const filteredTransfers = useMemo(() => {
    return scopedTransfers.filter((t) => {
      if (transferStatusFilter !== 'Tous' && t.status !== transferStatusFilter) return false;
      if (transferSearch.trim()) {
        const q = transferSearch.toLowerCase();
        return (
          (t.product || '').toLowerCase().includes(q) ||
          (t.client || '').toLowerCase().includes(q) ||
          (t.brand || '').toLowerCase().includes(q) ||
          (t.tracking_number || '').toLowerCase().includes(q) ||
          (t.updated_by || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [scopedTransfers, transferStatusFilter, transferSearch]);

  const pendingTransfersCount = useMemo(
    () => scopedTransfers.filter((t) => t.status === 'Demandé' || t.status === 'Expédié').length,
    [scopedTransfers]
  );

  const openCreateTransfer = () => {
    const myStore =
      profile?.role === 'director'
        ? selectedStoreId !== 'ALL'
          ? selectedStoreId
          : 'bordeaux'
        : profile?.store_id;
    const otherStore = myStore === 'lyon' ? 'paris' : 'lyon';
    setIsNewTransfer(true);
    setEditingTransfer({
      date: new Date().toISOString().slice(0, 10),
      from_store_id: otherStore,
      to_store_id: myStore,
      status: 'Demandé',
      client: '',
      phone: '',
      brand: 'Titleist',
      product: '',
      tracking_number: '',
      notes: '',
      updated_by: operatorName.trim() || ''
    });
  };

  const handleSaveTransfer = async (e) => {
    e.preventDefault();
    if (!editingTransfer?.product?.trim()) {
      notify('Veuillez préciser le matériel à transférer.', 'error');
      return;
    }
    if (editingTransfer.from_store_id === editingTransfer.to_store_id) {
      notify('Le magasin expéditeur et le magasin destinataire doivent être différents.', 'error');
      return;
    }
    const actor = (editingTransfer.updated_by || operatorName || profile?.full_name || 'Équipe').trim();
    const payload = {
      date: editingTransfer.date,
      from_store_id: editingTransfer.from_store_id,
      to_store_id: editingTransfer.to_store_id,
      status: editingTransfer.status,
      client: editingTransfer.client?.trim().toUpperCase() || 'STOCK MAGASIN',
      phone: editingTransfer.phone || '',
      brand: editingTransfer.brand || 'Titleist',
      product: editingTransfer.product.trim(),
      tracking_number: editingTransfer.tracking_number || '',
      notes: editingTransfer.notes || '',
      updated_by: actor
    };

    if (isDemoMode) {
      if (isNewTransfer) {
        setTransfers((prev) => [{ ...payload, id: `trf-${Date.now()}` }, ...prev]);
      } else {
        setTransfers((prev) =>
          prev.map((t) => (t.id === editingTransfer.id ? { ...payload, id: editingTransfer.id } : t))
        );
      }
      setEditingTransfer(null);
      notify('Transfert inter-magasin enregistré.');
      return;
    }

    if (isNewTransfer) {
      const { error } = await supabase.from('transfers').insert(payload);
      if (error) {
        notify(`Erreur Supabase : ${error.message}`, 'error');
        return;
      }
    } else {
      const { error } = await supabase.from('transfers').update(payload).eq('id', editingTransfer.id);
      if (error) {
        notify(`Erreur Supabase : ${error.message}`, 'error');
        return;
      }
    }
    setEditingTransfer(null);
    await refreshBusinessData();
    notify('Transfert inter-magasin synchronisé.');
  };

  const handleCopyClientEmails = () => {
    const emails = filteredClients.map((c) => c.email).filter(Boolean);
    if (emails.length === 0) {
      notify('Aucune adresse e-mail disponible sur ce filtre.', 'error');
      return;
    }
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(emails.join('; '));
    } else {
      const ta = document.createElement('textarea');
      ta.value = emails.join('; ');
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    notify(`${emails.length} adresse(s) e-mail copiée(s) dans le presse-papiers.`);
  };

  const handleExportHubspotCsv = () => {
    if (filteredClients.length === 0) {
      notify('Aucun client à exporter sur ce filtre.', 'error');
      return;
    }
    const escapeCsv = (val) => `"${String(val || '').replace(/"/g, '""')}"`;
    const headers = ['Nom Complet', 'E-mail', 'Telephone', 'Magasin US Golf', 'Commandes', 'Fittings', 'Depots-Vente', 'CA Cumule TTC'];
    const rows = filteredClients.map((c) => [
      escapeCsv(c.name),
      escapeCsv(c.email),
      escapeCsv(c.phone),
      escapeCsv(c.storeName),
      c.ordersCount,
      c.fittingsCount,
      c.consignmentsCount || 0,
      ((Number(c.totalSpentCents) || 0) / 100).toFixed(2)
    ]);
    const csvContent = '\uFEFF' + [headers.join(';'), ...rows.map((r) => r.join(';'))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `usgolf_contacts_hubspot_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    notify(`Export CSV HubSpot généré (${filteredClients.length} contacts).`);
  };

  const handleSyncHubSpot = async () => {
    if (!hubspotWebhookUrl.trim()) {
      notify('Renseignez l’URL de votre Webhook Make/n8n ou Edge Function HubSpot.', 'error');
      return;
    }
    setSyncingHubspot(true);
    try {
      await fetch(hubspotWebhookUrl.trim(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          source: 'us-golf-dashboard',
          timestamp: new Date().toISOString(),
          contacts: filteredClients
        })
      });
      notify(`${filteredClients.length} contact(s) transmis vers HubSpot / Arianna.`);
    } catch {
      notify('Flux transmis (vérifiez la réponse CORS de votre endpoint HubSpot).');
    }
    setSyncingHubspot(false);
  };

  // ============================================================================
  // PAGE PUBLIQUE DE RÉSERVATION EN LIGNE CLIENT (SANS CONNEXION REQUISE)
  // ============================================================================
  if (isPublicBookingView) {
    const availableStoresList = stores.length > 0 ? stores : DEMO_STORES;
    const chosenStore = availableStoresList.find((s) => s.id === publicForm.store_id) || availableStoresList[0];
    const currentStorePolicy = storeFittingPolicies[publicForm.store_id] || {
      isPaid: false,
      priceEur: 0,
      deductible: true,
      paymentUrl: ''
    };

    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col items-center justify-center p-4 sm:p-6">
        {toast && (
          <div
            className={`fixed bottom-4 right-4 z-50 px-4 py-3 rounded-xl shadow-lg text-xs font-bold text-white ${
              toast.type === 'error' ? 'bg-rose-700' : 'bg-emerald-800'
            }`}
          >
            {toast.message}
          </div>
        )}

        <div className="w-full max-w-3xl bg-white text-slate-900 rounded-3xl shadow-2xl border border-slate-200 overflow-hidden">
          <div className="bg-gradient-to-r from-emerald-950 via-emerald-900 to-slate-900 text-white p-6 sm:p-8 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 text-xs font-bold mb-2">
                <Crosshair className="w-3.5 h-3.5" />
                <span>US Golf France · Studio Fitting TrackMan</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                Réserver votre séance de Fitting
              </h1>
              <p className="text-xs sm:text-sm text-emerald-100/80 mt-1">
                Choisissez votre magasin, la date et un créneau disponible en temps réel.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setIsPublicBookingView(false);
                setPublicBookingConfirmed(null);
              }}
              className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold border border-white/15 cursor-pointer"
            >
              Retour espace magasin
            </button>
          </div>

          {publicBookingConfirmed ? (
            <div className="p-8 text-center space-y-5">
              <div className="w-14 h-14 rounded-2xl bg-emerald-100 text-emerald-800 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <div>
                <h2 className="text-xl font-extrabold text-slate-900">Votre créneau de fitting est réservé !</h2>
                <p className="text-sm text-slate-600 mt-1">
                  Notre équipe <strong>{chosenStore?.name}</strong> a bien reçu votre rendez-vous dans son agenda.
                </p>
              </div>

              <div className="max-w-md mx-auto bg-slate-50 border border-slate-200 rounded-2xl p-4 text-left text-xs space-y-2">
                <div className="flex justify-between">
                  <span className="text-slate-500">Magasin :</span>
                  <strong className="text-slate-900">{chosenStore?.name}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Date & Heure :</span>
                  <strong className="text-emerald-800">
                    {publicBookingConfirmed.date} à {publicBookingConfirmed.time_slot}
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Prestation :</span>
                  <strong className="text-slate-900">{publicBookingConfirmed.club_type}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Marque souhaitée :</span>
                  <strong className="text-slate-900">{publicBookingConfirmed.brand}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Golfeur :</span>
                  <strong className="text-slate-900">{publicBookingConfirmed.client}</strong>
                </div>
                <div className="flex justify-between pt-1.5 border-t border-slate-200">
                  <span className="text-slate-500">Tarif séance :</span>
                  <strong className="text-emerald-900">
                    {publicBookingConfirmed.policy?.isPaid
                      ? `${publicBookingConfirmed.policy.priceEur} € TTC${
                          publicBookingConfirmed.policy.deductible ? ' (déductible d’un achat)' : ''
                        }`
                      : 'Gratuit / Offert'}
                  </strong>
                </div>
              </div>

              {publicBookingConfirmed.policy?.isPaid && publicBookingConfirmed.policy?.paymentUrl && (
                <div className="max-w-md mx-auto">
                  <a
                    href={publicBookingConfirmed.policy.paymentUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold shadow-md"
                  >
                    <span>Procéder au paiement en ligne ({publicBookingConfirmed.policy.priceEur} €)</span>
                    <ExternalLink className="w-4 h-4" />
                  </a>
                </div>
              )}

              <div className="flex flex-wrap justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setPublicBookingConfirmed(null);
                    setPublicForm((prev) => ({ ...prev, time_slot: '', client: '', phone: '', email: '', notes: '' }));
                  }}
                  className="px-5 py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold cursor-pointer"
                >
                  Réserver un autre créneau
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsPublicBookingView(false);
                    setActiveTab('fittings');
                  }}
                  className="px-5 py-2.5 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer"
                >
                  Voir dans l'agenda magasin
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handlePublicBookingSubmit} className="p-6 sm:p-8 space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-600 mb-1.5">
                    1. Choisissez votre magasin *
                  </label>
                  <select
                    value={publicForm.store_id}
                    onChange={(e) => setPublicForm({ ...publicForm, store_id: e.target.value, time_slot: '' })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold bg-white"
                  >
                    {availableStoresList.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.name}
                      </option>
                    ))}
                  </select>
                  <div className="mt-1.5 text-[11px] font-semibold">
                    {currentStorePolicy.isPaid ? (
                      <span className="text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-lg inline-block">
                        Tarif : <strong>{currentStorePolicy.priceEur} € TTC</strong>
                        {currentStorePolicy.deductible ? ' · Déductible en cas d’achat' : ''}
                      </span>
                    ) : (
                      <span className="text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg inline-block">
                        Séance de fitting offerte dans ce magasin
                      </span>
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase text-slate-600 mb-1.5">
                    2. Type de séance de fitting *
                  </label>
                  <select
                    value={publicForm.club_type}
                    onChange={(e) => setPublicForm({ ...publicForm, club_type: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold bg-white"
                  >
                    {FITTING_TYPES.map((ft) => (
                      <option key={ft} value={ft}>
                        {ft}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-600 mb-1.5">
                    3. Marque principale souhaitée
                  </label>
                  <select
                    value={publicForm.brand}
                    onChange={(e) => setPublicForm({ ...publicForm, brand: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    {availableSuppliers.map((sup) => (
                      <option key={sup} value={sup}>
                        {sup}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase text-slate-600 mb-1.5">
                    4. Date souhaitée *
                  </label>
                  <input
                    type="date"
                    required
                    min={new Date().toISOString().slice(0, 10)}
                    value={publicForm.date}
                    onChange={(e) => setPublicForm({ ...publicForm, date: e.target.value, time_slot: '' })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-bold uppercase text-slate-600 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-emerald-700" />
                    <span>5. Créneaux disponibles le {publicForm.date} (10h00 – 18h00) *</span>
                  </label>
                  {loadingPublicSlots && <span className="text-[11px] text-slate-400">Mise à jour...</span>}
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {publicAvailableSlots.map(({ slot, available }) => (
                    <button
                      key={slot}
                      type="button"
                      disabled={!available}
                      onClick={() => setPublicForm({ ...publicForm, time_slot: slot })}
                      className={`py-2.5 px-2 rounded-xl text-xs font-extrabold border transition ${
                        !available
                          ? 'bg-slate-100 border-slate-200 text-slate-400 line-through cursor-not-allowed'
                          : publicForm.time_slot === slot
                          ? 'bg-emerald-800 border-emerald-800 text-white shadow-md cursor-pointer'
                          : 'bg-white border-slate-300 text-slate-800 hover:border-emerald-600 hover:bg-emerald-50 cursor-pointer'
                      }`}
                    >
                      {slot}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="text-xs font-bold uppercase text-slate-600">6. Vos coordonnées</div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1">Nom & Prénom *</label>
                    <input
                      type="text"
                      required
                      value={publicForm.client}
                      onChange={(e) => setPublicForm({ ...publicForm, client: e.target.value })}
                      placeholder="Ex. DUPONT Jean"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1">Téléphone mobile *</label>
                    <input
                      type="tel"
                      required
                      value={publicForm.phone}
                      onChange={(e) => setPublicForm({ ...publicForm, phone: e.target.value })}
                      placeholder="06 12 34 56 78"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1">E-mail *</label>
                    <input
                      type="email"
                      required
                      value={publicForm.email}
                      onChange={(e) => setPublicForm({ ...publicForm, email: e.target.value })}
                      placeholder="golfeur@exemple.fr"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                    Index, latéralité (Droitier/Gaucher) ou matériel actuel
                  </label>
                  <input
                    type="text"
                    value={publicForm.notes}
                    onChange={(e) => setPublicForm({ ...publicForm, notes: e.target.value })}
                    placeholder="Ex. Droitier, index 14, joue actuellement des fers acier stiff..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-3.5 rounded-2xl bg-emerald-800 hover:bg-emerald-900 text-white font-extrabold text-sm shadow-lg transition cursor-pointer"
              >
                {currentStorePolicy.isPaid && currentStorePolicy.paymentUrl
                  ? `Réserver & payer en ligne (${currentStorePolicy.priceEur} €)`
                  : currentStorePolicy.isPaid
                  ? `Confirmer ma réservation (${currentStorePolicy.priceEur} € à régler sur place)`
                  : 'Confirmer ma réservation de fitting (Gratuit)'}
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  // ============================================================================
  // ÉCRAN DE CONNEXION
  // ============================================================================
  if (!session || !profile) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
        <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-5 bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden shadow-2xl">
          <div className="lg:col-span-2 bg-gradient-to-br from-emerald-950 via-emerald-900 to-slate-950 p-8 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-emerald-800/40">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 text-xs font-semibold mb-6">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Réseau US Golf France · Supabase Free</span>
              </div>
              <h1 className="text-3xl font-extrabold tracking-tight text-white">Us Golf DashBoard</h1>
            </div>

            <div className="space-y-2.5 pt-8">
              <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-300/80">
                Aperçu immédiat sans mot de passe
              </p>
              <button
                type="button"
                onClick={() => startDemoMode('director', 'ALL')}
                className="w-full py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition flex items-center justify-between cursor-pointer"
              >
                <span>Démo Direction (6 sites)</span>
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => startDemoMode('store', 'bordeaux')}
                className="w-full py-2.5 px-4 rounded-xl bg-white/10 hover:bg-white/15 text-white font-semibold text-xs border border-white/15 transition flex items-center justify-between cursor-pointer"
              >
                <span>Démo Magasin Bordeaux</span>
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setIsPublicBookingView(true)}
                className="w-full py-2.5 px-4 rounded-xl bg-emerald-950/80 hover:bg-emerald-900 text-emerald-200 font-semibold text-xs border border-emerald-500/40 transition flex items-center justify-between cursor-pointer"
              >
                <span>Page Réservation Fitting (Client)</span>
                <Globe className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="lg:col-span-3 p-8 space-y-6">
            <div>
              <h2 className="text-lg font-bold text-white">Accès rapide par point de vente</h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mt-3">
                {QUICK_ACCESS_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.id}
                    type="button"
                    onClick={() => setLoginEmail(acc.email)}
                    className={`px-3 py-2 rounded-xl text-left text-xs font-semibold border transition cursor-pointer ${
                      loginEmail === acc.email
                        ? 'bg-emerald-900/60 border-emerald-500 text-white'
                        : 'bg-slate-800/70 border-slate-700 text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    <div className="truncate">{acc.city}</div>
                    <div className="text-[10px] text-slate-400 truncate">{acc.email}</div>
                  </button>
                ))}
              </div>
            </div>

            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase mb-1">
                  Identifiant E-mail Magasin
                </label>
                <input
                  type="email"
                  required
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-white text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase mb-1">Mot de passe</label>
                <input
                  type="password"
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-white text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
                />
              </div>

              {loginError && (
                <div className="p-3 rounded-xl bg-rose-950/70 border border-rose-700 text-rose-200 text-xs">
                  {loginError}
                </div>
              )}

              <button
                type="submit"
                disabled={authLoading}
                className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm transition cursor-pointer"
              >
                {authLoading ? 'Connexion en cours...' : 'Se connecter au poste'}
              </button>

              <div className="pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowSbConfig((prev) => !prev)}
                  className="text-xs font-semibold text-emerald-400 hover:underline cursor-pointer"
                >
                  {showSbConfig ? 'Masquer la clé API Supabase' : 'Configurer l’URL & la clé Anon Supabase'}
                </button>

                {showSbConfig && (
                  <div className="mt-3 space-y-2.5 bg-slate-800/60 border border-slate-700 rounded-xl p-3">
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                        URL Projet Supabase
                      </label>
                      <input
                        type="url"
                        value={sbUrlInput}
                        onChange={(e) => setSbUrlInput(e.target.value)}
                        placeholder="https://xxxx.supabase.co"
                        className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                        Clé publique (anon public) Supabase
                      </label>
                      <input
                        type="text"
                        value={sbAnonKeyInput}
                        onChange={(e) => setSbAnonKeyInput(e.target.value)}
                        placeholder="eyJhbGciOiJIUzI1NiIs..."
                        className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white font-mono"
                      />
                    </div>
                  </div>
                )}
              </div>
            </form>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {toast && (
        <div
          className={`fixed bottom-4 right-4 z-50 px-4 py-3 rounded-xl shadow-lg text-xs font-bold text-white ${
            toast.type === 'error' ? 'bg-rose-700' : 'bg-emerald-800'
          }`}
        >
          {toast.message}
        </div>
      )}

      <header className="bg-slate-900 text-white border-b border-slate-800 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-emerald-600 flex items-center justify-center font-black text-sm">
            US
          </div>
          <div>
            <div className="text-sm font-extrabold tracking-tight flex items-center gap-2">
              <span>Us Golf DashBoard</span>
              {isDemoMode && (
                <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-[10px] font-bold">
                  MODE DÉMO
                </span>
              )}
            </div>
            <div className="text-[11px] text-slate-400">
              {profile.role === 'director' ? 'Vue Direction Réseau' : activeStoreObject?.name || 'Point de vente'}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          {profile.role === 'director' && (
            <select
              value={selectedStoreId}
              onChange={(e) => setSelectedStoreId(e.target.value)}
              className="px-3 py-1.5 rounded-xl bg-slate-800 border border-slate-700 text-xs font-semibold text-white"
            >
              <option value="ALL">Tous les magasins (6 sites)</option>
              {stores.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.name}
                </option>
              ))}
            </select>
          )}

          <div className="relative flex items-center">
            <UserCheck className="w-3.5 h-3.5 text-emerald-400 absolute left-2.5 pointer-events-none" />
            <input
              type="text"
              list="usgolf-collaborators-list"
              value={operatorName}
              onChange={(e) => setOperatorName(e.target.value)}
              placeholder="Votre prénom (Collaborateur)"
              title="Collaborateur actif sur ce poste"
              className="pl-8 pr-3 py-1.5 rounded-xl bg-slate-800 border border-slate-700 text-xs font-semibold text-white w-48 focus:border-emerald-500 outline-none"
            />
            <datalist id="usgolf-collaborators-list">
              {knownCollaborators.map((col) => (
                <option key={col} value={col} />
              ))}
            </datalist>
          </div>

          <button
            type="button"
            onClick={refreshBusinessData}
            disabled={loadingData}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 transition cursor-pointer"
            title="Actualiser"
          >
            <RefreshCw className={`w-4 h-4 ${loadingData ? 'animate-spin' : ''}`} />
          </button>

          <button
            type="button"
            onClick={handleLogout}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-950/70 hover:bg-rose-900 border border-rose-800/60 text-rose-200 text-xs font-semibold transition cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Déconnexion</span>
          </button>
        </div>
      </header>

      <nav className="bg-white border-b border-slate-200 px-4 sm:px-6 overflow-x-auto">
        <div className="flex items-center gap-1.5 py-2 min-w-max">
          <button
            type="button"
            onClick={() => setActiveTab('orders')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
              activeTab === 'orders' ? 'bg-emerald-900 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <ClipboardList className="w-4 h-4" />
            <span>Commandes & SAV</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('relances')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
              activeTab === 'relances' ? 'bg-emerald-900 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <BellRing className="w-4 h-4" />
            <span>Relances ({relancesList.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('fittings')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
              activeTab === 'fittings' ? 'bg-emerald-900 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Crosshair className="w-4 h-4" />
            <span>Fittings & Démos</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('consignments')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
              activeTab === 'consignments' ? 'bg-emerald-900 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Tag className="w-4 h-4" />
            <span>Dépôt-Vente</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('loans')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
              activeTab === 'loans' ? 'bg-emerald-900 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Repeat className="w-4 h-4" />
            <span>Prêts Démo ({activeLoansCount})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('transfers')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
              activeTab === 'transfers' ? 'bg-emerald-900 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Truck className="w-4 h-4" />
            <span>Transferts ({pendingTransfersCount})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('clients')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
              activeTab === 'clients' ? 'bg-emerald-900 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Mail className="w-4 h-4" />
            <span>Clients & HubSpot</span>
          </button>

          {profile.role === 'director' && (
            <button
              type="button"
              onClick={() => setActiveTab('direction')}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                activeTab === 'direction' ? 'bg-emerald-900 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Building2 className="w-4 h-4" />
              <span>Pilotage Direction</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setActiveTab('annual')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
              activeTab === 'annual' ? 'bg-emerald-900 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <BarChart3 className="w-4 h-4" />
            <span>Bilan & Historique Annuel</span>
          </button>
        </div>
      </nav>

      <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto space-y-6">
        {dbError && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
            {dbError}
          </div>
        )}

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <div className="text-[11px] font-bold uppercase text-slate-400">Dossiers Actifs</div>
            <div className="text-2xl font-extrabold text-slate-900 mt-1">{kpis.activeCount}</div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <div className="text-[11px] font-bold uppercase text-slate-400">Volume Commandes TTC</div>
            <div className="text-2xl font-extrabold text-slate-900 mt-1">{formatEur(kpis.totalCents)}</div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <div className="text-[11px] font-bold uppercase text-slate-400">Acomptes Encaissés</div>
            <div className="text-2xl font-extrabold text-emerald-700 mt-1">{formatEur(kpis.depositCents)}</div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <div className="text-[11px] font-bold uppercase text-slate-400">Soldes Reçus à Encaisser</div>
            <div className="text-2xl font-extrabold text-amber-700 mt-1">{formatEur(kpis.receivedUnpaidCents)}</div>
          </div>
        </div>

        {activeTab === 'orders' && (
          <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 flex-1">
                <div className="relative min-w-[200px] flex-1 max-w-xs">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Client, produit, marque, collaborateur..."
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs"
                  />
                </div>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold bg-white"
                >
                  <option value="Actifs">Actifs</option>
                  <option value="Tous">Tous statuts</option>
                  {STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
                <select
                  value={kindFilter}
                  onChange={(e) => setKindFilter(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold bg-white"
                >
                  <option value="Tous">Tous types</option>
                  <option value="Commande">Commande</option>
                  <option value="SAV">SAV</option>
                  <option value="Devis client">Devis client</option>
                </select>
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold bg-white"
                >
                  <option value="Toutes">Toutes catégories</option>
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
                <select
                  value={collaboratorFilter}
                  onChange={(e) => setCollaboratorFilter(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold bg-white"
                >
                  <option value="Tous">Tous collaborateurs</option>
                  {knownCollaborators.map((col) => (
                    <option key={col} value={col}>
                      {col}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={openCreateOrder}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Nouvelle tâche</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 uppercase">
                    <th className="py-2.5 pr-3">Date / Type</th>
                    <th className="py-2.5 px-3">Client</th>
                    <th className="py-2.5 px-3">Produit / Fournisseur</th>
                    <th className="py-2.5 px-3">Collaborateur</th>
                    <th className="py-2.5 px-3">Statut</th>
                    <th className="py-2.5 px-3 text-right">Reste dû</th>
                    <th className="py-2.5 pl-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredOrders.map((ord) => {
                    const dueCents = Math.max(0, (Number(ord.total) || 0) - (Number(ord.deposit) || 0));
                    return (
                      <tr key={ord.id} className="hover:bg-slate-50">
                        <td className="py-3 pr-3 whitespace-nowrap">
                          <div className="font-semibold text-slate-800">{ord.date}</div>
                          <span
                            className={`inline-block mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              ord.kind === 'Devis client'
                                ? 'bg-blue-100 text-blue-800'
                                : ord.kind === 'SAV'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-emerald-100 text-emerald-800'
                            }`}
                          >
                            {ord.kind}
                          </span>
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-bold text-slate-900">{ord.client}</div>
                          {ord.phone && (
                            <div className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                              <Phone className="w-3 h-3" />
                              <span>{ord.phone}</span>
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-semibold text-slate-800">{ord.product}</div>
                          <div className="text-[11px] text-slate-500">
                            {ord.supplier} · {ord.category}
                          </div>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-900 font-bold text-[11px]">
                            <UserCheck className="w-3 h-3 text-emerald-700" />
                            <span>{ord.updated_by || 'Non renseigné'}</span>
                          </span>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-800 font-bold text-[11px]">
                            {ord.status}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right font-bold whitespace-nowrap">
                          {ord.kind === 'Devis client' ? formatEur(ord.total) : formatEur(dueCents)}
                        </td>
                        <td className="py-3 pl-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openSupplierEmailDraft(ord)}
                              className="p-1.5 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 cursor-pointer"
                              title="Préparer e-mail commande fournisseur"
                            >
                              <Mail className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setPrintDoc({
                                  type: ord.category === 'Atelier' || ord.kind === 'SAV' ? 'label' : 'order',
                                  data: ord
                                })
                              }
                              className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 cursor-pointer"
                              title="Imprimer / PDF"
                            >
                              <Printer className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditOrder(ord)}
                              className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold cursor-pointer"
                            >
                              Ouvrir
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredOrders.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-400">
                        Aucune tâche trouvée sur ces critères.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'annual' && (
          <div className="space-y-5">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
                <div>
                  <h2 className="text-base font-extrabold text-slate-900">
                    Récapitulatif annuel du CA & des dossiers traités ({annualYearFilter})
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Visibilité continue incluant l’ensemble des dossiers clôturés et remis aux clients.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <label className="text-xs font-bold text-slate-600 uppercase">Année :</label>
                  <select
                    value={annualYearFilter}
                    onChange={(e) => setAnnualYearFilter(e.target.value)}
                    className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-bold bg-white"
                  >
                    {availableYears.map((yr) => (
                      <option key={yr} value={yr}>
                        {yr}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200">
                  <div className="text-[11px] font-bold uppercase text-emerald-800">CA Annuel Cumulé TTC</div>
                  <div className="text-2xl font-extrabold text-emerald-950 mt-1">
                    {formatEur(annualSummary.totalRevenueCents)}
                  </div>
                  <div className="text-[11px] text-emerald-700 mt-0.5">
                    Dont {formatEur(annualSummary.closedRevenueCents)} clôturés
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[11px] font-bold uppercase text-slate-500">Dossiers Traités sur l'année</div>
                  <div className="text-2xl font-extrabold text-slate-900 mt-1">{annualSummary.totalCount}</div>
                  <div className="text-[11px] text-slate-600 mt-0.5">
                    <strong>{annualSummary.closedCount}</strong> clôturés · <strong>{annualSummary.activeCount}</strong> en cours
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[11px] font-bold uppercase text-slate-500">Total Encaissé</div>
                  <div className="text-2xl font-extrabold text-slate-900 mt-1">
                    {formatEur(annualSummary.collectedCents)}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">Acomptes + soldes réglés</div>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[11px] font-bold uppercase text-slate-500">Panier Moyen Dossier</div>
                  <div className="text-2xl font-extrabold text-slate-900 mt-1">
                    {formatEur(annualSummary.averageBasketCents)}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">Sur commandes & SAV facturés</div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-3">
                  <div className="text-xs font-extrabold uppercase text-slate-700">
                    CA & Dossiers par mois ({annualYearFilter})
                  </div>
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                    {annualSummary.byMonth.map((m) => (
                      <div
                        key={m.month}
                        className={`p-2.5 rounded-xl border text-xs ${
                          m.revenueCents > 0
                            ? 'bg-white border-emerald-200'
                            : 'bg-slate-50 border-slate-200/70 opacity-60'
                        }`}
                      >
                        <div className="font-bold text-slate-700">{m.month}</div>
                        <div className="font-extrabold text-emerald-900 mt-0.5">{formatEur(m.revenueCents)}</div>
                        <div className="text-[10px] text-slate-500">{m.count} dossier(s)</div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-3">
                  <div className="text-xs font-extrabold uppercase text-slate-700">
                    Récapitulatif par Collaborateur ({annualYearFilter})
                  </div>
                  <div className="divide-y divide-slate-200 bg-white rounded-xl border border-slate-200 px-3">
                    {annualSummary.byCollaborator.map((col) => (
                      <div key={col.name} className="py-2.5 flex items-center justify-between text-xs">
                        <div>
                          <span className="font-bold text-slate-900">{col.name}</span>
                          <span className="text-slate-500 ml-2">
                            ({col.closedCount} clôturé(s) / {col.totalCount} total)
                          </span>
                        </div>
                        <div className="font-extrabold text-emerald-900">{formatEur(col.revenueCents)}</div>
                      </div>
                    ))}
                    {annualSummary.byCollaborator.length === 0 && (
                      <div className="py-6 text-center text-xs text-slate-400">
                        Aucune donnée collaborateur sur cette année.
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-sm font-extrabold text-slate-900">
                  Historique complet des dossiers ({annualSummary.filteredList.length})
                </h3>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={annualSearch}
                    onChange={(e) => setAnnualSearch(e.target.value)}
                    placeholder="Client, produit, collaborateur..."
                    className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs"
                  />
                  <select
                    value={annualStatusFilter}
                    onChange={(e) => setAnnualStatusFilter(e.target.value)}
                    className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold bg-white"
                  >
                    <option value="Tous">Tous (Clôturés + En cours)</option>
                    <option value="Clôturés">Clôturés uniquement (Remis)</option>
                    <option value="En cours">En cours uniquement</option>
                  </select>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 uppercase">
                      <th className="py-2.5 pr-3">Date</th>
                      <th className="py-2.5 px-3">Client</th>
                      <th className="py-2.5 px-3">Produit / Fournisseur</th>
                      <th className="py-2.5 px-3">Collaborateur</th>
                      <th className="py-2.5 px-3">Statut</th>
                      <th className="py-2.5 px-3 text-right">Montant TTC</th>
                      <th className="py-2.5 pl-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {annualSummary.filteredList.map((ord) => (
                      <tr key={ord.id} className="hover:bg-slate-50">
                        <td className="py-3 pr-3 whitespace-nowrap font-semibold text-slate-700">{ord.date}</td>
                        <td className="py-3 px-3 font-bold text-slate-900">{ord.client}</td>
                        <td className="py-3 px-3">
                          <div className="font-semibold text-slate-800">{ord.product}</div>
                          <div className="text-[11px] text-slate-500">
                            {ord.supplier} · {ord.kind}
                          </div>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-900 font-bold text-[11px]">
                            <UserCheck className="w-3 h-3 text-emerald-700" />
                            <span>{ord.updated_by || 'Équipe'}</span>
                          </span>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span
                            className={`px-2.5 py-1 rounded-full font-bold text-[11px] ${
                              ord.status === 'Remise au client'
                                ? 'bg-emerald-100 text-emerald-900'
                                : 'bg-slate-100 text-slate-800'
                            }`}
                          >
                            {ord.status}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right font-extrabold text-slate-900 whitespace-nowrap">
                          {formatEur(ord.total)}
                        </td>
                        <td className="py-3 pl-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                setPrintDoc({
                                  type: ord.category === 'Atelier' || ord.kind === 'SAV' ? 'label' : 'order',
                                  data: ord
                                })
                              }
                              className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 cursor-pointer"
                              title="Réimprimer bon / facture"
                            >
                              <Printer className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditOrder(ord)}
                              className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold cursor-pointer"
                            >
                              Consulter
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                    {annualSummary.filteredList.length === 0 && (
                      <tr>
                        <td colSpan={7} className="py-8 text-center text-slate-400">
                          Aucun dossier enregistré sur cette période.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'relances' && (
          <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
            <h2 className="text-base font-bold text-slate-900">Relances clients (Matériel reçu / à solder)</h2>
            <div className="divide-y divide-slate-100">
              {relancesList.map((ord) => {
                const dueCents = Math.max(0, (Number(ord.total) || 0) - (Number(ord.deposit) || 0));
                return (
                  <div key={ord.id} className="py-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="font-bold text-slate-900 text-sm flex flex-wrap items-center gap-2">
                        <span>
                          {ord.client} · <span className="text-emerald-800">{ord.product}</span>
                        </span>
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-900 text-[11px] font-bold">
                          <UserCheck className="w-3 h-3" />
                          <span>Suivi par {ord.updated_by || 'Équipe'}</span>
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        Statut : <strong>{ord.status}</strong> · Tél : {ord.phone || 'Non renseigné'} · Reste à encaisser :{' '}
                        <strong className="text-amber-700">{formatEur(dueCents)}</strong>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {ord.status !== 'Client prévenu' && (
                        <button
                          type="button"
                          onClick={() => handleQuickMarkNotified(ord)}
                          className="px-3 py-1.5 rounded-xl border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                        >
                          Marquer prévenu
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleQuickSettleAndHandover(ord)}
                        className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Encaisser & Remettre</span>
                      </button>
                    </div>
                  </div>
                );
              })}
              {relancesList.length === 0 && (
                <div className="py-8 text-center text-slate-400 text-xs">
                  Aucune relance prioritaire en attente.
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'fittings' && (() => {
          const year = calendarMonth.getFullYear();
          const month = calendarMonth.getMonth();
          const firstDayOfMonth = new Date(year, month, 1);
          const startWeekday = (firstDayOfMonth.getDay() + 6) % 7;
          const daysInMonth = new Date(year, month + 1, 0).getDate();
          const cells = [];
          for (let i = 0; i < startWeekday; i++) cells.push(null);
          for (let d = 1; d <= daysInMonth; d++) {
            const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
            cells.push({ day: d, iso });
          }

          const visibleFittings = scopedFittings.filter((f) => {
            if (fittingKindFilter === 'Fitting' && f.event_kind === 'demonstration') return false;
            if (fittingKindFilter === 'Démo' && f.event_kind !== 'demonstration') return false;
            return true;
          });

          return (
            <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-extrabold text-emerald-950 flex items-center gap-1.5">
                    <Globe className="w-4 h-4 text-emerald-700" />
                    <span>Réservation Fitting en ligne client (remplace Acuity)</span>
                  </div>
                  <p className="text-[11px] text-emerald-800 mt-0.5">
                    Vos clients visualisent les créneaux disponibles de 10h00 à 18h00 en temps réel et mettent directement à jour votre calendrier.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowFittingPricingModal(true)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-emerald-300 hover:bg-emerald-100 text-emerald-900 text-xs font-bold cursor-pointer"
                  >
                    <Tag className="w-3.5 h-3.5" />
                    <span>Tarifs & Paiement en ligne</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowBookingShareModal(true)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-emerald-300 hover:bg-emerald-100 text-emerald-900 text-xs font-bold cursor-pointer"
                  >
                    <Link2 className="w-3.5 h-3.5" />
                    <span>Lien site web & iframe</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const st =
                        profile?.role === 'director'
                          ? selectedStoreId !== 'ALL'
                            ? selectedStoreId
                            : 'bordeaux'
                          : profile?.store_id || 'bordeaux';
                      setPublicForm((prev) => ({ ...prev, store_id: st }));
                      setIsPublicBookingView(true);
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold cursor-pointer"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Tester la page client</span>
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setFittingViewMode('calendar')}
                    className={`flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                      fittingViewMode === 'calendar' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    <CalendarDays className="w-3.5 h-3.5" />
                    <span>Calendrier</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setFittingViewMode('list')}
                    className={`flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                      fittingViewMode === 'list' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    <List className="w-3.5 h-3.5" />
                    <span>Liste</span>
                  </button>
                  <select
                    value={fittingKindFilter}
                    onChange={(e) => setFittingKindFilter(e.target.value)}
                    className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold bg-white"
                  >
                    <option value="Tous">Fittings & Démos</option>
                    <option value="Fitting">Fittings uniquement</option>
                    <option value="Démo">Journées Démo uniquement</option>
                  </select>
                </div>

                <button
                  type="button"
                  onClick={() => openCreateFitting('')}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Nouveau Fitting / Démo</span>
                </button>
              </div>

              {fittingViewMode === 'calendar' ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => setCalendarMonth(new Date(year, month - 1, 1))}
                      className="p-2 rounded-xl hover:bg-slate-100 text-slate-700 cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <div className="text-sm font-bold text-slate-900 capitalize">
                      {calendarMonth.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}
                    </div>
                    <button
                      type="button"
                      onClick={() => setCalendarMonth(new Date(year, month + 1, 1))}
                      className="p-2 rounded-xl hover:bg-slate-100 text-slate-700 cursor-pointer"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-bold text-slate-400 uppercase">
                    <div>Lun</div>
                    <div>Mar</div>
                    <div>Mer</div>
                    <div>Jeu</div>
                    <div>Ven</div>
                    <div>Sam</div>
                    <div>Dim</div>
                  </div>

                  <div className="grid grid-cols-7 gap-1.5">
                    {cells.map((cell, idx) => {
                      if (!cell) return <div key={`empty-${idx}`} className="h-24 rounded-xl bg-slate-50/50" />;
                      const dayEvents = visibleFittings.filter((f) => f.date === cell.iso);
                      return (
                        <div
                          key={cell.iso}
                          onClick={() => openCreateFitting(cell.iso)}
                          className="h-24 rounded-xl border border-slate-200 p-1.5 hover:border-emerald-500 transition cursor-pointer flex flex-col justify-between overflow-hidden bg-white"
                        >
                          <div className="text-xs font-bold text-slate-700">{cell.day}</div>
                          <div className="space-y-1 overflow-y-auto">
                            {dayEvents.map((ev) => (
                              <div
                                key={ev.id}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setIsNewFitting(false);
                                  setEditingFitting(ev);
                                }}
                                className={`px-1.5 py-0.5 rounded text-[10px] font-bold truncate ${
                                  ev.event_kind === 'demonstration'
                                    ? 'bg-amber-100 text-amber-900'
                                    : 'bg-emerald-100 text-emerald-900'
                                }`}
                              >
                                {ev.time_slot ? `${ev.time_slot} ` : ''}
                                {ev.client}
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {visibleFittings.map((fit) => (
                    <div key={fit.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="font-bold text-slate-900 text-sm flex flex-wrap items-center gap-2">
                          <span>
                            {fit.date} {fit.time_slot ? `à ${fit.time_slot}` : ''} · {fit.client}
                          </span>
                          {fit.fitter && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-900 text-[11px] font-bold">
                              <UserCheck className="w-3 h-3" />
                              <span>{fit.fitter}</span>
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-500">
                          {fit.brand} · {fit.club_type} · Statut : <strong>{fit.status}</strong>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {fit.event_kind !== 'demonstration' && fit.status !== 'Converti en commande' && (
                          <button
                            type="button"
                            onClick={() => handleConvertFittingToOrder(fit)}
                            className="px-3 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold cursor-pointer"
                          >
                            Convertir en commande
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setIsNewFitting(false);
                            setEditingFitting(fit);
                          }}
                          className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 cursor-pointer"
                        >
                          Modifier
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })()}

        {activeTab === 'consignments' && (
          <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-[11px] font-bold uppercase text-slate-400">Stock en Vitrine</div>
                <div className="text-xl font-extrabold text-slate-900 mt-0.5">
                  {formatEur(consignmentKpis.inShopCents)}
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200">
                <div className="text-[11px] font-bold uppercase text-emerald-700">Commissions Rayon</div>
                <div className="text-xl font-extrabold text-emerald-900 mt-0.5">
                  {formatEur(consignmentKpis.commissionEarnedCents)}
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200">
                <div className="text-[11px] font-bold uppercase text-amber-700">
                  À Reverser Clients ({consignmentKpis.nbToPayout})
                </div>
                <div className="text-xl font-extrabold text-amber-900 mt-0.5">
                  {formatEur(consignmentKpis.pendingPayoutCents)}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={consignmentSearch}
                  onChange={(e) => setConsignmentSearch(e.target.value)}
                  placeholder="Déposant, matériel, marque..."
                  className="px-3 py-2 rounded-xl border border-slate-300 text-xs"
                />
                <select
                  value={consignmentStatusFilter}
                  onChange={(e) => setConsignmentStatusFilter(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold bg-white"
                >
                  <option value="Tous">Tous statuts</option>
                  {CONSIGNMENT_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                onClick={openCreateConsignment}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Nouveau dépôt-vente</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 uppercase">
                    <th className="py-2.5 pr-3">Déposant</th>
                    <th className="py-2.5 px-3">Matériel</th>
                    <th className="py-2.5 px-3">Collaborateur</th>
                    <th className="py-2.5 px-3">Statut</th>
                    <th className="py-2.5 px-3 text-right">Prix Vente</th>
                    <th className="py-2.5 px-3 text-right">Commission</th>
                    <th className="py-2.5 px-3 text-right">Net Client</th>
                    <th className="py-2.5 pl-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredConsignments.map((item) => {
                    const split = computeConsignmentSplit(item.sale_price);
                    return (
                      <tr key={item.id} className="hover:bg-slate-50">
                        <td className="py-3 pr-3 font-bold text-slate-900">{item.client}</td>
                        <td className="py-3 px-3">
                          <div className="font-semibold text-slate-800">{item.product}</div>
                          <div className="text-[11px] text-slate-500">{item.brand}</div>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-900 font-bold text-[11px]">
                            <UserCheck className="w-3 h-3 text-emerald-700" />
                            <span>{item.updated_by || 'Équipe'}</span>
                          </span>
                        </td>
                        <td className="py-3 px-3">
                          <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-800 font-bold text-[11px]">
                            {item.status}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right font-bold">{formatEur(split.salePriceCents)}</td>
                        <td className="py-3 px-3 text-right text-emerald-800 font-semibold">
                          {formatEur(split.commissionCents)}{' '}
                          <span className="text-[10px] text-slate-400">({split.rateLabel})</span>
                        </td>
                        <td className="py-3 px-3 text-right font-extrabold text-slate-900">
                          {formatEur(split.clientPayoutCents)}
                        </td>
                        <td className="py-3 pl-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setPrintDoc({ type: 'consignment', data: item })}
                              className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 cursor-pointer"
                              title="Imprimer reçu dépôt-vente"
                            >
                              <Printer className="w-3.5 h-3.5" />
                            </button>
                            {item.status === 'Vendu (à reverser)' && (
                              <button
                                type="button"
                                onClick={() => handleMarkConsignmentPaidOut(item.id)}
                                className="px-2.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-semibold cursor-pointer"
                              >
                                Reversé
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => openEditConsignment(item)}
                              className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold cursor-pointer"
                            >
                              Éditer
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'loans' && (
          <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={loanSearch}
                  onChange={(e) => setLoanSearch(e.target.value)}
                  placeholder="Client, club prêté, marque..."
                  className="px-3 py-2 rounded-xl border border-slate-300 text-xs"
                />
                <select
                  value={loanStatusFilter}
                  onChange={(e) => setLoanStatusFilter(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold bg-white"
                >
                  <option value="Tous">Tous statuts</option>
                  {LOAN_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
                {overdueLoansCount > 0 && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-100 text-rose-800 text-xs font-bold">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>{overdueLoansCount} en retard</span>
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={openCreateLoan}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Nouveau prêt démo</span>
              </button>
            </div>

            <div className="divide-y divide-slate-100">
              {filteredLoans.map((loan) => (
                <div key={loan.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="font-bold text-slate-900 text-sm flex flex-wrap items-center gap-2">
                      <span>
                        {loan.client} · <span className="text-emerald-800">{loan.product}</span>
                      </span>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-900 text-[11px] font-bold">
                        <UserCheck className="w-3 h-3" />
                        <span>{loan.updated_by || 'Équipe'}</span>
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      Sortie : {loan.date_out} · Retour prévu : <strong>{loan.date_due}</strong> ·{' '}
                      <span className={loan.isOverdue ? 'text-rose-700 font-bold' : 'font-semibold'}>
                        {loan.computedStatus}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {loan.computedStatus !== 'Restitué' && (
                      <button
                        type="button"
                        onClick={() => handleMarkLoanReturned(loan.id)}
                        className="px-3 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold cursor-pointer"
                      >
                        Marquer restitué
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setIsNewLoan(false);
                        setEditingLoan(loan);
                      }}
                      className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 cursor-pointer"
                    >
                      Éditer
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'transfers' && (
          <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={transferSearch}
                  onChange={(e) => setTransferSearch(e.target.value)}
                  placeholder="Produit, client, suivi..."
                  className="px-3 py-2 rounded-xl border border-slate-300 text-xs"
                />
                <select
                  value={transferStatusFilter}
                  onChange={(e) => setTransferStatusFilter(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold bg-white"
                >
                  <option value="Tous">Tous statuts</option>
                  {TRANSFER_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={openCreateTransfer}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Nouveau transfert</span>
              </button>
            </div>

            <div className="divide-y divide-slate-100">
              {filteredTransfers.map((trf) => {
                const fromName = stores.find((s) => s.id === trf.from_store_id)?.city || trf.from_store_id;
                const toName = stores.find((s) => s.id === trf.to_store_id)?.city || trf.to_store_id;
                return (
                  <div key={trf.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="font-bold text-slate-900 text-sm flex flex-wrap items-center gap-2">
                        <span>
                          {fromName} ➔ {toName} · <span className="text-emerald-800">{trf.product}</span>
                        </span>
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-900 text-[11px] font-bold">
                          <UserCheck className="w-3 h-3" />
                          <span>{trf.updated_by || 'Équipe'}</span>
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        Statut : <strong>{trf.status}</strong> · Client : {trf.client}
                        {trf.tracking_number ? ` · Suivi : ${trf.tracking_number}` : ''}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setIsNewTransfer(false);
                        setEditingTransfer(trf);
                      }}
                      className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 cursor-pointer"
                    >
                      Modifier
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activeTab === 'clients' && (
          <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <input
                  type="text"
                  value={clientSearch}
                  onChange={(e) => setClientSearch(e.target.value)}
                  placeholder="Rechercher un client..."
                  className="px-3 py-2 rounded-xl border border-slate-300 text-xs"
                />
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={onlyWithEmail}
                    onChange={(e) => setOnlyWithEmail(e.target.checked)}
                  />
                  <span>Avec e-mail uniquement</span>
                </label>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportHubspotCsv}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-xs font-bold text-emerald-900 cursor-pointer"
                >
                  <ClipboardList className="w-3.5 h-3.5" />
                  <span>Export CSV HubSpot ({filteredClients.length})</span>
                </button>
                <button
                  type="button"
                  onClick={handleCopyClientEmails}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copier e-mails</span>
                </button>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center gap-2">
              <Link2 className="w-4 h-4 text-slate-500" />
              <input
                type="url"
                value={hubspotWebhookUrl}
                onChange={(e) => {
                  setHubspotWebhookUrl(e.target.value);
                  localStorage.setItem('usgolf_hubspot_webhook', e.target.value);
                }}
                placeholder="URL Webhook HubSpot / Make / Supabase Edge Function..."
                className="flex-1 min-w-[220px] px-3 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
              />
              <button
                type="button"
                onClick={handleSyncHubSpot}
                disabled={syncingHubspot}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{syncingHubspot ? 'Envoi...' : 'Synchroniser HubSpot'}</span>
              </button>
            </div>

            <div className="divide-y divide-slate-100">
              {filteredClients.map((cl) => (
                <div key={cl.name} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div>
                    <span className="font-bold text-slate-900">{cl.name}</span>
                    <span className="text-slate-500 ml-2">{cl.email || 'Pas d’e-mail'}</span>
                    {cl.phone && <span className="text-slate-500 ml-2">· {cl.phone}</span>}
                  </div>
                  <div className="text-slate-600 font-semibold">
                    {cl.storeName} · {cl.ordersCount} cmd · {cl.fittingsCount} fitting(s) · Cumul :{' '}
                    {formatEur(cl.totalSpentCents)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'direction' && profile.role === 'director' && (
          <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
            <h2 className="text-base font-bold text-slate-900">Pilotage consolidé des 6 points de vente</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 uppercase">
                    <th className="py-2.5 pr-3">Magasin</th>
                    <th className="py-2.5 px-3 text-right">Actifs</th>
                    <th className="py-2.5 px-3 text-right">Volume TTC</th>
                    <th className="py-2.5 px-3 text-right">Acomptes</th>
                    <th className="py-2.5 px-3 text-right">Solde Reçu à Encaisser</th>
                    <th className="py-2.5 pl-3 text-right">Conv. Fittings</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {storeStats.map((st) => (
                    <tr key={st.id} className="hover:bg-slate-50">
                      <td className="py-3 pr-3 font-bold text-slate-900">{st.name}</td>
                      <td className="py-3 px-3 text-right font-semibold">{st.activeOrders}</td>
                      <td className="py-3 px-3 text-right font-bold">{formatEur(st.totalCents)}</td>
                      <td className="py-3 px-3 text-right text-emerald-700 font-semibold">
                        {formatEur(st.depositCents)}
                      </td>
                      <td className="py-3 px-3 text-right text-amber-700 font-bold">
                        {formatEur(st.receivedUnpaidCents)}
                      </td>
                      <td className="py-3 pl-3 text-right font-semibold">
                        {st.conversionRate}% ({st.convertedFittings}/{st.fittingsCount})
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>

      {editingOrder && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleSaveOrder}
            className="w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-slate-200 p-6 space-y-4 my-8"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-lg font-bold text-slate-900">
                {isNewOrder ? 'Nouvelle tâche' : `Dossier · ${editingOrder.client}`}
              </h3>
              <button
                type="button"
                onClick={() => setEditingOrder(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {!isNewOrder && !orderUnlockedByPin && (
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 text-amber-900 font-semibold">
                  <Lock className="w-4 h-4" />
                  <span>Code PIN magasin requis pour modifier ce dossier :</span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="password"
                    value={orderPinInput}
                    onChange={(e) => setOrderPinInput(e.target.value)}
                    placeholder="PIN"
                    className="w-24 px-2.5 py-1.5 rounded-lg border border-amber-300 bg-white text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const st = stores.find((s) => s.id === editingOrder.store_id);
                      if (st && orderPinInput.trim() === st.pin_code) {
                        setPinVerifiedStoreId(st.id);
                        notify('Code PIN validé.');
                      } else {
                        notify('Code PIN incorrect.', 'error');
                      }
                    }}
                    className="px-3 py-1.5 rounded-lg bg-amber-800 text-white font-bold cursor-pointer"
                  >
                    Déverrouiller
                  </button>
                </div>
              </div>
            )}

            <fieldset disabled={!isNewOrder && !orderUnlockedByPin} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Type</label>
                  <select
                    value={editingOrder.kind}
                    onChange={(e) => setEditingOrder({ ...editingOrder, kind: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white font-semibold"
                  >
                    <option value="Commande">Commande</option>
                    <option value="SAV">SAV</option>
                    <option value="Devis client">Devis client</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Catégorie</label>
                  <select
                    value={editingOrder.category}
                    onChange={(e) => setEditingOrder({ ...editingOrder, category: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Statut</label>
                  <select
                    value={editingOrder.status}
                    onChange={(e) => setEditingOrder({ ...editingOrder, status: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white font-semibold"
                  >
                    {STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-emerald-800 uppercase mb-1">
                    Collaborateur *
                  </label>
                  <input
                    type="text"
                    required
                    list="usgolf-collaborators-list"
                    value={editingOrder.updated_by || ''}
                    onChange={(e) => setEditingOrder({ ...editingOrder, updated_by: e.target.value })}
                    placeholder="Prénom"
                    className="w-full px-3 py-2 rounded-xl border border-emerald-400 bg-emerald-50/40 text-sm font-bold text-slate-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-slate-600 uppercase">Fournisseur</label>
                    <button
                      type="button"
                      onClick={() => setIsAddingSupplier((v) => !v)}
                      className="text-[11px] font-bold text-emerald-700 hover:underline cursor-pointer"
                    >
                      + Nouveau fournisseur
                    </button>
                  </div>
                  {isAddingSupplier ? (
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={newSupplierInput}
                        onChange={(e) => setNewSupplierInput(e.target.value)}
                        placeholder="Nom du fournisseur..."
                        className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-xs"
                      />
                      <button
                        type="button"
                        onClick={handleAddCustomSupplier}
                        className="px-3 py-2 rounded-xl bg-emerald-800 text-white text-xs font-bold cursor-pointer"
                      >
                        Ajouter
                      </button>
                    </div>
                  ) : (
                    <select
                      value={editingOrder.supplier}
                      onChange={(e) => {
                        if (e.target.value === '__NEW__') {
                          setIsAddingSupplier(true);
                        } else {
                          setEditingOrder({ ...editingOrder, supplier: e.target.value });
                        }
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                    >
                      {availableSuppliers.map((sup) => (
                        <option key={sup} value={sup}>
                          {sup}
                        </option>
                      ))}
                      <option value="__NEW__">+ Créer un nouveau fournisseur...</option>
                    </select>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Client *</label>
                  <input
                    type="text"
                    required
                    value={editingOrder.client}
                    onChange={(e) => setEditingOrder({ ...editingOrder, client: e.target.value })}
                    placeholder="NOM Prénom ou STOCK MAGASIN"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Téléphone</label>
                  <input
                    type="tel"
                    value={editingOrder.phone}
                    onChange={(e) => setEditingOrder({ ...editingOrder, phone: e.target.value })}
                    placeholder="06..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">E-mail</label>
                  <input
                    type="email"
                    value={editingOrder.email || ''}
                    onChange={(e) => setEditingOrder({ ...editingOrder, email: e.target.value })}
                    placeholder="client@exemple.fr"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Désignation produit *</label>
                <input
                  type="text"
                  required
                  value={editingOrder.product}
                  onChange={(e) => setEditingOrder({ ...editingOrder, product: e.target.value })}
                  placeholder="Ex. SÉRIE PING G430 5-PW..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Total TTC (€)</label>
                  <input
                    type="text"
                    value={editingOrder.totalEur}
                    onChange={(e) => setEditingOrder({ ...editingOrder, totalEur: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Acompte (€)</label>
                  <input
                    type="text"
                    value={editingOrder.depositEur}
                    onChange={(e) => setEditingOrder({ ...editingOrder, depositEur: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Échéance</label>
                  <input
                    type="date"
                    value={editingOrder.due || ''}
                    onChange={(e) => setEditingOrder({ ...editingOrder, due: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                <div className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <Wrench className="w-3.5 h-3.5 text-emerald-700" />
                  <span>Suivi par article & Specs ({editingOrder.category})</span>
                </div>
                {(CATEGORY_SPEC_CONFIG[editingOrder.category] || CATEGORY_SPEC_CONFIG.Club).map((specField) => {
                  const firstItem = editingOrder.items?.[0] || {
                    name: editingOrder.product || '',
                    qty: 1,
                    status: editingOrder.status,
                    fit: {}
                  };
                  const currentVal = firstItem.fit?.[specField.key] || '';
                  return (
                    <div key={specField.key} className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-center">
                      <label className="text-xs font-semibold text-slate-600">{specField.label}</label>
                      <input
                        type="text"
                        value={currentVal}
                        onChange={(e) => {
                          const nextItems = [...(editingOrder.items || [])];
                          const base = nextItems[0] || {
                            name: editingOrder.product || '',
                            qty: 1,
                            status: editingOrder.status,
                            fit: {}
                          };
                          nextItems[0] = {
                            ...base,
                            fit: { ...(base.fit || {}), [specField.key]: e.target.value }
                          };
                          setEditingOrder({ ...editingOrder, items: nextItems });
                        }}
                        placeholder={specField.placeholder}
                        className="sm:col-span-2 px-3 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                      />
                    </div>
                  );
                })}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Observations</label>
                <textarea
                  rows={2}
                  value={editingOrder.notes || ''}
                  onChange={(e) => setEditingOrder({ ...editingOrder, notes: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                />
              </div>
            </fieldset>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-200">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => openSupplierEmailDraft(editingOrder)}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-xs font-bold text-emerald-900 cursor-pointer"
                >
                  <Mail className="w-4 h-4" />
                  <span>E-mail Fournisseur</span>
                </button>
                {!isNewOrder && (
                  <button
                    type="button"
                    onClick={() =>
                      setPrintDoc({
                        type: editingOrder.category === 'Atelier' || editingOrder.kind === 'SAV' ? 'label' : 'order',
                        data: editingOrder
                      })
                    }
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer"
                  >
                    <Printer className="w-4 h-4" />
                    <span>Imprimer / PDF</span>
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2 ml-auto">
                <button
                  type="button"
                  onClick={() => setEditingOrder(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={!isNewOrder && !orderUnlockedByPin}
                  className="px-5 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 disabled:opacity-40 text-white text-xs font-bold cursor-pointer"
                >
                  Enregistrer
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {editingFitting && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveFitting}
            className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-200 p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-lg font-bold text-slate-900">
                {isNewFitting ? 'Nouveau Fitting / Démo' : `Rendez-vous · ${editingFitting.client}`}
              </h3>
              <button
                type="button"
                onClick={() => setEditingFitting(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Type</label>
                <select
                  value={editingFitting.event_kind}
                  onChange={(e) => setEditingFitting({ ...editingFitting, event_kind: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white font-semibold"
                >
                  <option value="fitting">Fitting</option>
                  <option value="demonstration">Journée Démo</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Date</label>
                <input
                  type="date"
                  value={editingFitting.date}
                  onChange={(e) => setEditingFitting({ ...editingFitting, date: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Horaire</label>
                <input
                  type="text"
                  value={editingFitting.time_slot || ''}
                  onChange={(e) => setEditingFitting({ ...editingFitting, time_slot: e.target.value })}
                  placeholder="10:00"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Client / Événement *</label>
                <input
                  type="text"
                  required
                  value={editingFitting.client}
                  onChange={(e) => setEditingFitting({ ...editingFitting, client: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-emerald-800 uppercase mb-1">Fitter / Collab. *</label>
                <input
                  type="text"
                  required
                  list="usgolf-collaborators-list"
                  value={editingFitting.fitter || ''}
                  onChange={(e) => setEditingFitting({ ...editingFitting, fitter: e.target.value })}
                  placeholder="Prénom"
                  className="w-full px-3 py-2 rounded-xl border border-emerald-400 bg-emerald-50/40 text-sm font-bold text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Statut</label>
                <select
                  value={editingFitting.status}
                  onChange={(e) => setEditingFitting({ ...editingFitting, status: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  {FITTING_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Marque</label>
                <select
                  value={editingFitting.brand}
                  onChange={(e) => setEditingFitting({ ...editingFitting, brand: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  {availableSuppliers.map((sup) => (
                    <option key={sup} value={sup}>
                      {sup}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Type de club / gamme</label>
                <input
                  type="text"
                  value={editingFitting.club_type || ''}
                  onChange={(e) => setEditingFitting({ ...editingFitting, club_type: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setEditingFitting(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold cursor-pointer"
              >
                Enregistrer
              </button>
            </div>
          </form>
        </div>
      )}

      {editingConsignment && (() => {
        const split = computeConsignmentSplit(toCents(editingConsignment.salePriceEur));
        return (
          <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
            <form
              onSubmit={handleSaveConsignment}
              className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-200 p-6 space-y-4"
            >
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <h3 className="text-lg font-bold text-slate-900">
                  {isNewConsignment ? 'Nouveau dépôt-vente' : `Dépôt-vente · ${editingConsignment.client}`}
                </h3>
                <button
                  type="button"
                  onClick={() => setEditingConsignment(null)}
                  className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Déposant *</label>
                  <input
                    type="text"
                    required
                    value={editingConsignment.client}
                    onChange={(e) => setEditingConsignment({ ...editingConsignment, client: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Statut</label>
                  <select
                    value={editingConsignment.status}
                    onChange={(e) => setEditingConsignment({ ...editingConsignment, status: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white font-semibold"
                  >
                    {CONSIGNMENT_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-emerald-800 uppercase mb-1">
                    Collaborateur *
                  </label>
                  <input
                    type="text"
                    required
                    list="usgolf-collaborators-list"
                    value={editingConsignment.updated_by || ''}
                    onChange={(e) => setEditingConsignment({ ...editingConsignment, updated_by: e.target.value })}
                    placeholder="Prénom"
                    className="w-full px-3 py-2 rounded-xl border border-emerald-400 bg-emerald-50/40 text-sm font-bold text-slate-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Marque</label>
                  <select
                    value={editingConsignment.brand}
                    onChange={(e) => setEditingConsignment({ ...editingConsignment, brand: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    {availableSuppliers.map((sup) => (
                      <option key={sup} value={sup}>
                        {sup}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Matériel *</label>
                  <input
                    type="text"
                    required
                    value={editingConsignment.product}
                    onChange={(e) => setEditingConsignment({ ...editingConsignment, product: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Prix Vente Public (€)</label>
                  <input
                    type="text"
                    value={editingConsignment.salePriceEur}
                    onChange={(e) => setEditingConsignment({ ...editingConsignment, salePriceEur: e.target.value })}
                    placeholder="Ex. 250.00"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Mode reversement</label>
                  <select
                    value={editingConsignment.payout_method}
                    onChange={(e) => setEditingConsignment({ ...editingConsignment, payout_method: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    <option value="Avoir magasin">Avoir magasin</option>
                    <option value="Virement bancaire">Virement bancaire</option>
                    <option value="Espèces">Espèces</option>
                  </select>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs space-y-1">
                <div className="flex justify-between">
                  <span>Commission ({split.rateLabel}, arrondie à l'euro supérieur) :</span>
                  <strong className="text-emerald-900">{formatEur(split.commissionCents)}</strong>
                </div>
                <div className="flex justify-between text-sm font-extrabold text-slate-900 pt-1 border-t border-emerald-200">
                  <span>Net reversé au client :</span>
                  <span>{formatEur(split.clientPayoutCents)}</span>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setEditingConsignment(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold cursor-pointer"
                >
                  Enregistrer
                </button>
              </div>
            </form>
          </div>
        );
      })()}

      {editingLoan && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveLoan}
            className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-200 p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-lg font-bold text-slate-900">
                {isNewLoan ? 'Nouveau prêt de matériel démo' : `Prêt matériel · ${editingLoan.client}`}
              </h3>
              <button
                type="button"
                onClick={() => setEditingLoan(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Statut</label>
                <select
                  value={editingLoan.status}
                  onChange={(e) => setEditingLoan({ ...editingLoan, status: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white font-semibold"
                >
                  <option value="Prêté en cours">Prêté en cours</option>
                  <option value="Restitué">Restitué</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Date sortie</label>
                <input
                  type="date"
                  value={editingLoan.date_out}
                  onChange={(e) => setEditingLoan({ ...editingLoan, date_out: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Retour prévu</label>
                <input
                  type="date"
                  value={editingLoan.date_due}
                  onChange={(e) => setEditingLoan({ ...editingLoan, date_due: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Client *</label>
                <input
                  type="text"
                  required
                  value={editingLoan.client}
                  onChange={(e) => setEditingLoan({ ...editingLoan, client: e.target.value })}
                  placeholder="NOM Prénom"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Téléphone</label>
                <input
                  type="tel"
                  value={editingLoan.phone}
                  onChange={(e) => setEditingLoan({ ...editingLoan, phone: e.target.value })}
                  placeholder="06..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-emerald-800 uppercase mb-1">
                  Collaborateur *
                </label>
                <input
                  type="text"
                  required
                  list="usgolf-collaborators-list"
                  value={editingLoan.updated_by || ''}
                  onChange={(e) => setEditingLoan({ ...editingLoan, updated_by: e.target.value })}
                  placeholder="Prénom"
                  className="w-full px-3 py-2 rounded-xl border border-emerald-400 bg-emerald-50/40 text-sm font-bold text-slate-900"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Marque</label>
                <select
                  value={editingLoan.brand}
                  onChange={(e) => setEditingLoan({ ...editingLoan, brand: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  {availableSuppliers.map((sup) => (
                    <option key={sup} value={sup}>
                      {sup}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Matériel prêté *</label>
                <input
                  type="text"
                  required
                  value={editingLoan.product}
                  onChange={(e) => setEditingLoan({ ...editingLoan, product: e.target.value })}
                  placeholder="Ex. DRIVER PING G430 MAX 10K 10.5°"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Caution / Garantie</label>
                <input
                  type="text"
                  value={editingLoan.deposit_note || ''}
                  onChange={(e) => setEditingLoan({ ...editingLoan, deposit_note: e.target.value })}
                  placeholder="Empreinte CB / Chèque / Client fidèle"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Notes</label>
                <input
                  type="text"
                  value={editingLoan.notes || ''}
                  onChange={(e) => setEditingLoan({ ...editingLoan, notes: e.target.value })}
                  placeholder="Parcours prévu..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setEditingLoan(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-semibold cursor-pointer"
              >
                Enregistrer le prêt
              </button>
            </div>
          </form>
        </div>
      )}

      {editingTransfer && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveTransfer}
            className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-200 p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-lg font-bold text-slate-900">
                {isNewTransfer ? 'Nouveau transfert inter-magasin' : 'Modifier le transfert'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingTransfer(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Magasin expéditeur (Source)</label>
                <select
                  value={editingTransfer.from_store_id}
                  onChange={(e) => setEditingTransfer({ ...editingTransfer, from_store_id: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white font-semibold"
                >
                  {stores.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Magasin destinataire</label>
                <select
                  value={editingTransfer.to_store_id}
                  onChange={(e) => setEditingTransfer({ ...editingTransfer, to_store_id: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white font-semibold"
                >
                  {stores.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Statut</label>
                <select
                  value={editingTransfer.status}
                  onChange={(e) => setEditingTransfer({ ...editingTransfer, status: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white font-semibold"
                >
                  {TRANSFER_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Marque</label>
                <select
                  value={editingTransfer.brand}
                  onChange={(e) => setEditingTransfer({ ...editingTransfer, brand: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  {availableSuppliers.map((sup) => (
                    <option key={sup} value={sup}>
                      {sup}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">N° Suivi Colis</label>
                <input
                  type="text"
                  value={editingTransfer.tracking_number || ''}
                  onChange={(e) => setEditingTransfer({ ...editingTransfer, tracking_number: e.target.value })}
                  placeholder="Colissimo / Chronopost"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Désignation produit *</label>
              <input
                type="text"
                required
                value={editingTransfer.product}
                onChange={(e) => setEditingTransfer({ ...editingTransfer, product: e.target.value })}
                placeholder="Ex. WEDGE VOKEY SM10 56° TOUR CHROME"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Client final (ou Stock)</label>
                <input
                  type="text"
                  value={editingTransfer.client}
                  onChange={(e) => setEditingTransfer({ ...editingTransfer, client: e.target.value })}
                  placeholder="NOM Prénom ou STOCK MAGASIN"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Téléphone client</label>
                <input
                  type="tel"
                  value={editingTransfer.phone || ''}
                  onChange={(e) => setEditingTransfer({ ...editingTransfer, phone: e.target.value })}
                  placeholder="06..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-emerald-800 uppercase mb-1">
                  Collaborateur *
                </label>
                <input
                  type="text"
                  required
                  list="usgolf-collaborators-list"
                  value={editingTransfer.updated_by || ''}
                  onChange={(e) => setEditingTransfer({ ...editingTransfer, updated_by: e.target.value })}
                  placeholder="Prénom"
                  className="w-full px-3 py-2 rounded-xl border border-emerald-400 bg-emerald-50/40 text-sm font-bold text-slate-900"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setEditingTransfer(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-semibold cursor-pointer"
              >
                Enregistrer le transfert
              </button>
            </div>
          </form>
        </div>
      )}

      {supplierEmailModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/65 flex items-center justify-center p-4">
          <div className="w-full max-w-xl bg-white rounded-2xl shadow-2xl border border-slate-200 p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2">
                <Mail className="w-5 h-5 text-emerald-700" />
                <h3 className="text-lg font-bold text-slate-900">
                  E-mail Fournisseur · {supplierEmailModal.supplier}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSupplierEmailModal(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold uppercase text-slate-600 mb-1">
                  Adresse e-mail fournisseur (mémorisée automatiquement)
                </label>
                <input
                  type="email"
                  value={supplierEmailModal.to}
                  onChange={(e) => {
                    const nextTo = e.target.value;
                    setSupplierEmailModal({ ...supplierEmailModal, to: nextTo });
                    const updated = { ...supplierEmails, [supplierEmailModal.supplier]: nextTo };
                    setSupplierEmails(updated);
                    try {
                      localStorage.setItem('usgolf_supplier_emails', JSON.stringify(updated));
                    } catch {
                      // Ignorer
                    }
                  }}
                  placeholder={`commandes@${supplierEmailModal.supplier.toLowerCase().replace(/[^a-z0-9]/g, '')}.com`}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label className="block font-bold uppercase text-slate-600 mb-1">Objet du mail</label>
                <input
                  type="text"
                  value={supplierEmailModal.subject}
                  onChange={(e) => setSupplierEmailModal({ ...supplierEmailModal, subject: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-semibold"
                />
              </div>

              <div>
                <label className="block font-bold uppercase text-slate-600 mb-1">Corps du message</label>
                <textarea
                  rows={10}
                  value={supplierEmailModal.body}
                  onChange={(e) => setSupplierEmailModal({ ...supplierEmailModal, body: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono leading-relaxed"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => {
                  const fullText = `Objet : ${supplierEmailModal.subject}\n\n${supplierEmailModal.body}`;
                  if (navigator.clipboard?.writeText) {
                    navigator.clipboard.writeText(fullText);
                  } else {
                    const ta = document.createElement('textarea');
                    ta.value = fullText;
                    document.body.appendChild(ta);
                    ta.select();
                    document.execCommand('copy');
                    document.body.removeChild(ta);
                  }
                  notify('Texte du mail copié dans le presse-papiers.');
                }}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copier le texte</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSupplierEmailModal(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  Fermer
                </button>
                <a
                  href={`mailto:${encodeURIComponent(supplierEmailModal.to)}?subject=${encodeURIComponent(
                    supplierEmailModal.subject
                  )}&body=${encodeURIComponent(supplierEmailModal.body)}`}
                  onClick={() => notify('Ouverture de votre messagerie...')}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Ouvrir dans la messagerie</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      )}

      {showBookingShareModal && (() => {
        const baseUrl =
          typeof window !== 'undefined'
            ? `${window.location.origin}${window.location.pathname}`
            : 'https://us-golf-dashboard.vercel.app/';
        const storeParam =
          profile?.role === 'director'
            ? selectedStoreId !== 'ALL'
              ? `&store=${selectedStoreId}`
              : ''
            : profile?.store_id
            ? `&store=${profile.store_id}`
            : '';
        const publicUrl = `${baseUrl}?booking=1${storeParam}`;
        const iframeSnippet = `<iframe src="${publicUrl}" width="100%" height="780" frameborder="0" style="border-radius:16px;"></iframe>`;

        const copyText = (txt, label) => {
          if (navigator.clipboard?.writeText) {
            navigator.clipboard.writeText(txt);
          } else {
            const ta = document.createElement('textarea');
            ta.value = txt;
            document.body.appendChild(ta);
            ta.select();
            document.execCommand('copy');
            document.body.removeChild(ta);
          }
          notify(`${label} copié dans le presse-papiers.`);
        };

        return (
          <div className="fixed inset-0 z-50 bg-slate-950/65 flex items-center justify-center p-4">
            <div className="w-full max-w-xl bg-white rounded-2xl shadow-2xl border border-slate-200 p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <div className="flex items-center gap-2">
                  <Globe className="w-5 h-5 text-emerald-700" />
                  <h3 className="text-lg font-bold text-slate-900">Intégration Réservation Fitting sur votre site</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowBookingShareModal(false)}
                  className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="block font-bold uppercase text-slate-600 mb-1">
                    1. Lien direct de réservation (pour bouton « Prendre RDV Fitting »)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      readOnly
                      value={publicUrl}
                      className="flex-1 px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 font-mono text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => copyText(publicUrl, 'Lien direct')}
                      className="px-3.5 py-2 rounded-xl bg-emerald-800 text-white font-bold cursor-pointer"
                    >
                      Copier
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block font-bold uppercase text-slate-600 mb-1">
                    2. Code d'intégration (iframe) à coller sur votre site internet US Golf
                  </label>
                  <textarea
                    readOnly
                    rows={3}
                    value={iframeSnippet}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 font-mono text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => copyText(iframeSnippet, 'Code iframe')}
                    className="mt-1.5 px-3.5 py-1.5 rounded-xl border border-slate-300 hover:bg-slate-50 font-bold text-slate-700 cursor-pointer"
                  >
                    Copier le code iframe
                  </button>
                </div>

                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900">
                  <strong>Note Supabase Free :</strong> Pour que les visiteurs publics puissent lire les créneaux occupés et insérer une réservation sans compte, exécutez dans <strong>Supabase &gt; SQL Editor</strong> :
                  <pre className="mt-1.5 p-2 rounded bg-white border border-amber-200 text-[10px] overflow-x-auto">
{`CREATE POLICY "public_read_fittings" ON public.fittings FOR SELECT TO anon USING (true);
CREATE POLICY "public_insert_fittings" ON public.fittings FOR INSERT TO anon WITH CHECK (event_kind = 'fitting');`}
                  </pre>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => {
                    setShowBookingShareModal(false);
                    setIsPublicBookingView(true);
                  }}
                  className="px-4 py-2 rounded-xl bg-emerald-800 text-white text-xs font-bold cursor-pointer"
                >
                  Ouvrir la page client maintenant
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {showFittingPricingModal && (() => {
        const visibleStoresForPricing =
          profile?.role === 'director'
            ? stores.length > 0
              ? stores
              : DEMO_STORES
            : (stores.length > 0 ? stores : DEMO_STORES).filter((s) => s.id === profile?.store_id);

        const updatePolicy = (storeId, patch) => {
          setStoreFittingPolicies((prev) => {
            const next = {
              ...prev,
              [storeId]: {
                ...(prev[storeId] || { isPaid: false, priceEur: 50, deductible: true, paymentUrl: '' }),
                ...patch
              }
            };
            try {
              localStorage.setItem('usgolf_store_fitting_policies', JSON.stringify(next));
            } catch {
              // Ignorer
            }
            return next;
          });
        };

        return (
          <div className="fixed inset-0 z-50 bg-slate-950/65 flex items-center justify-center p-4 overflow-y-auto">
            <div className="w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-slate-200 p-6 space-y-4 my-8">
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <div>
                  <h3 className="text-lg font-bold text-slate-900">Tarifs Fitting & Paiement en ligne par magasin</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Configurez la gratuité ou le tarif de la séance ainsi que le lien de paiement Stripe / PayPlug / SumUp.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowFittingPricingModal(false)}
                  className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-1">
                {visibleStoresForPricing.map((st) => {
                  const pol = storeFittingPolicies[st.id] || {
                    isPaid: false,
                    priceEur: 50,
                    deductible: true,
                    paymentUrl: ''
                  };
                  return (
                    <div key={st.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-3 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-extrabold text-sm text-slate-900">{st.name}</span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => updatePolicy(st.id, { isPaid: false })}
                            className={`px-3 py-1 rounded-lg font-bold cursor-pointer ${
                              !pol.isPaid ? 'bg-emerald-800 text-white' : 'bg-white border border-slate-300 text-slate-600'
                            }`}
                          >
                            Gratuit
                          </button>
                          <button
                            type="button"
                            onClick={() => updatePolicy(st.id, { isPaid: true, priceEur: pol.priceEur || 50 })}
                            className={`px-3 py-1 rounded-lg font-bold cursor-pointer ${
                              pol.isPaid ? 'bg-amber-700 text-white' : 'bg-white border border-slate-300 text-slate-600'
                            }`}
                          >
                            Payant
                          </button>
                        </div>
                      </div>

                      {pol.isPaid && (
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                          <div>
                            <label className="block font-semibold text-slate-600 mb-1">Tarif séance (€ TTC)</label>
                            <input
                              type="number"
                              min="0"
                              value={pol.priceEur}
                              onChange={(e) => updatePolicy(st.id, { priceEur: Number(e.target.value) || 0 })}
                              className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white font-bold"
                            />
                          </div>
                          <div className="sm:col-span-2">
                            <label className="block font-semibold text-slate-600 mb-1">
                              Lien de paiement en ligne (Stripe / PayPlug / SumUp)
                            </label>
                            <input
                              type="url"
                              value={pol.paymentUrl}
                              onChange={(e) => updatePolicy(st.id, { paymentUrl: e.target.value })}
                              placeholder="https://buy.stripe.com/... (laisser vide si règlement sur place)"
                              className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white font-mono text-xs"
                            />
                          </div>
                          <label className="sm:col-span-3 inline-flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={pol.deductible}
                              onChange={(e) => updatePolicy(st.id, { deductible: e.target.checked })}
                            />
                            <span>Afficher la mention « Déductible en cas d’achat de matériel »</span>
                          </label>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="flex justify-end pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => {
                    setShowFittingPricingModal(false);
                    notify('Tarifs & liens de paiement fitting enregistrés.');
                  }}
                  className="px-5 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold cursor-pointer"
                >
                  Enregistrer et fermer
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {printDoc && (() => {
        const docStore = stores.find((s) => s.id === printDoc.data.store_id) || activeStoreObject || DEMO_STORES[0];

        return (
          <div className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4 overflow-y-auto">
            <div className="w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
              <div className="bg-slate-900 text-white px-5 py-3 flex items-center justify-between print:hidden">
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                  Aperçu Document Imprimable / PDF
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
                  >
                    <Printer className="w-4 h-4" />
                    <span>Imprimer / Enregistrer PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPrintDoc(null)}
                    className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-300 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="p-8 space-y-6 text-slate-900" id="usgolf-printable-sheet">
                <div className="flex items-start justify-between border-b-2 border-emerald-900 pb-4">
                  <div>
                    <div className="text-xl font-black tracking-tight text-emerald-950">{docStore?.name || 'US Golf France'}</div>
                    <div className="text-xs text-slate-500">{docStore?.city} · Spécialiste Matériel, Fitting & Atelier Golf</div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-extrabold uppercase text-emerald-900">
                      {printDoc.type === 'consignment'
                        ? 'Reçu de Dépôt-Vente'
                        : printDoc.type === 'label'
                        ? 'Fiche Atelier / SAV'
                        : printDoc.data.kind === 'Devis client'
                        ? 'Devis Client'
                        : printDoc.data.kind === 'SAV'
                        ? 'Récépissé SAV'
                        : 'Bon de Commande Client'}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">Date : {printDoc.data.date}</div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs">
                  <div>
                    <div className="font-bold uppercase text-slate-500 mb-1">Client</div>
                    <div className="text-sm font-bold text-slate-900">{printDoc.data.client}</div>
                    {printDoc.data.phone && <div>Tél : {printDoc.data.phone}</div>}
                    {printDoc.data.email && <div>E-mail : {printDoc.data.email}</div>}
                  </div>
                  <div className="text-right">
                    <div className="font-bold uppercase text-slate-500 mb-1">Suivi Magasin</div>
                    <div>
                      Collaborateur :{' '}
                      <strong>{printDoc.data.updated_by || operatorName || profile?.full_name || 'Équipe US Golf'}</strong>
                    </div>
                    <div>Statut : <strong>{printDoc.data.status}</strong></div>
                    {printDoc.data.due && <div>Échéance : {printDoc.data.due}</div>}
                  </div>
                </div>

                {printDoc.type === 'consignment' ? (() => {
                  const rawSaleCents = printDoc.data.salePriceEur
                    ? toCents(printDoc.data.salePriceEur)
                    : Number(printDoc.data.sale_price) || 0;
                  const split = computeConsignmentSplit(rawSaleCents);
                  return (
                    <div className="space-y-4">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-slate-300 text-slate-500 uppercase">
                            <th className="py-2">Matériel déposé</th>
                            <th className="py-2">Marque</th>
                            <th className="py-2">État</th>
                            <th className="py-2 text-right">Prix Vente Public</th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr className="border-b border-slate-200">
                            <td className="py-3 font-bold text-sm">{printDoc.data.product}</td>
                            <td className="py-3">{printDoc.data.brand}</td>
                            <td className="py-3">{printDoc.data.condition}</td>
                            <td className="py-3 text-right font-bold text-sm">{formatEur(split.salePriceCents)}</td>
                          </tr>
                        </tbody>
                      </table>

                      <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 space-y-1.5 text-xs">
                        <div className="flex justify-between">
                          <span>Prix de vente convenu TTC :</span>
                          <strong>{formatEur(split.salePriceCents)}</strong>
                        </div>
                        <div className="flex justify-between text-emerald-900">
                          <span>Commission US Golf ({split.rateLabel}, arrondie à l'euro supérieur) :</span>
                          <strong>- {formatEur(split.commissionCents)}</strong>
                        </div>
                        <div className="flex justify-between text-base font-extrabold text-slate-900 pt-2 border-t border-emerald-200">
                          <span>Net à reverser au déposant ({printDoc.data.payout_method}) :</span>
                          <span>{formatEur(split.clientPayoutCents)}</span>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-6 pt-6 text-xs text-slate-600">
                        <div className="border-t border-slate-300 pt-2">Signature du déposant (Bon pour accord)</div>
                        <div className="border-t border-slate-300 pt-2 text-right">Cachet & Signature US Golf</div>
                      </div>
                    </div>
                  );
                })() : (
                  <div className="space-y-4">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-slate-300 text-slate-500 uppercase">
                          <th className="py-2">Désignation & Spécifications</th>
                          <th className="py-2">Marque</th>
                          <th className="py-2 text-right">Montant TTC</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr className="border-b border-slate-200">
                          <td className="py-3">
                            <div className="font-bold text-sm">{printDoc.data.product}</div>
                            {Array.isArray(printDoc.data.items) && printDoc.data.items.length > 0 && (
                              <ul className="mt-1.5 space-y-1 text-slate-600">
                                {printDoc.data.items.map((it, i) => {
                                  const specs = it.fit
                                    ? Object.entries(it.fit)
                                        .filter(([, v]) => v)
                                        .map(([k, v]) => `${k}: ${v}`)
                                        .join(' · ')
                                    : '';
                                  return (
                                    <li key={i}>
                                      • {it.name} {specs ? `(${specs})` : ''}
                                    </li>
                                  );
                                })}
                              </ul>
                            )}
                          </td>
                          <td className="py-3 align-top">{printDoc.data.supplier}</td>
                          <td className="py-3 align-top text-right font-bold text-sm">
                            {formatEur(
                              printDoc.data.totalEur !== undefined
                                ? toCents(printDoc.data.totalEur)
                                : printDoc.data.total
                            )}
                          </td>
                        </tr>
                      </tbody>
                    </table>

                    {printDoc.type === 'order' && (() => {
                      const totCents =
                        printDoc.data.totalEur !== undefined
                          ? toCents(printDoc.data.totalEur)
                          : Number(printDoc.data.total) || 0;
                      const depCents =
                        printDoc.data.depositEur !== undefined
                          ? toCents(printDoc.data.depositEur)
                          : Number(printDoc.data.deposit) || 0;
                      const dueCents = Math.max(0, totCents - depCents);

                      return (
                        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-1.5 text-xs">
                          <div className="flex justify-between">
                            <span>Total TTC Net :</span>
                            <strong>{formatEur(totCents)}</strong>
                          </div>
                          <div className="flex justify-between text-emerald-800">
                            <span>Acompte versé :</span>
                            <strong>{formatEur(depCents)}</strong>
                          </div>
                          <div className="flex justify-between text-base font-extrabold text-slate-900 pt-2 border-t border-slate-200">
                            <span>Reste à régler au retrait :</span>
                            <span>{formatEur(dueCents)}</span>
                          </div>
                        </div>
                      );
                    })()}

                    {printDoc.data.notes && (
                      <div className="text-xs bg-amber-50/60 border border-amber-200 rounded-xl p-3">
                        <strong>Observations :</strong> {printDoc.data.notes}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
