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
  Globe,
  Clock
} from 'lucide-react';

// ============================================================================
// CONFIGURATION SUPABASE PRO (CLIENT AUTONOME SANS DÉPENDANCE EXTERNE)
// ============================================================================
const DEFAULT_SUPABASE_URL = 'https://nhbcgfmyqmnbpjqajyif.supabase.co';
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
            error: { message: 'Clé Anon Supabase manquante. Renseignez-la dans la configuration Supabase ci-dessous.' }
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
      },
      async resetPasswordForEmail(email, { redirectTo } = {}) {
        const { url, anonKey } = getConfig();
        if (!url || !anonKey) {
          return { error: { message: 'Clé Anon Supabase manquante.' } };
        }
        try {
          const qs = redirectTo ? `?redirect_to=${encodeURIComponent(redirectTo)}` : '';
          const res = await fetch(`${url}/auth/v1/recover${qs}`, {
            method: 'POST',
            headers: {
              apikey: anonKey,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({ email })
          });
          if (!res.ok) {
            const errData = await res.json().catch(() => ({}));
            return { error: { message: errData.error_description || errData.msg || 'Impossible d’envoyer l’e-mail de réinitialisation.' } };
          }
          return { error: null };
        } catch (err) {
          return { error: { message: err.message } };
        }
      },
      async updateUser({ password }, recoveryToken) {
        const { url, anonKey } = getConfig();
        const token = recoveryToken || currentSession?.access_token;
        if (!url || !anonKey || !token) {
          return { error: { message: 'Session de réinitialisation invalide ou expirée.' } };
        }
        try {
          const res = await fetch(`${url}/auth/v1/user`, {
            method: 'PUT',
            headers: {
              apikey: anonKey,
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({ password })
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) {
            return { error: { message: data.error_description || data.msg || 'Erreur lors de la mise à jour du mot de passe.' } };
          }
          return { data, error: null };
        } catch (err) {
          return { error: { message: err.message } };
        }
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
// CONSTANTES MÉTIER, RÉFÉRENTIEL DES 6 POINTS DE VENTE & ÉQUIPES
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
const CONSIGNMENT_STATUSES = ['En vitrine', 'Vendu (à reverser)', 'Reversé / Clôturé', 'Restitué'];
const LOAN_STATUSES = ['Prêté en cours', 'En retard', 'Restitué'];
const TRANSFER_STATUSES = ['Demandé', 'Expédié', 'Reçu en magasin', 'Annulé'];

const STORE_TEAMS = {
  bordeaux: {
    manager: 'Benjamin',
    members: ['Benjamin', 'Aubin', 'Marc', 'Thomas']
  },
  lyon: {
    manager: 'Valérie',
    members: ['Valérie', 'Arthur', 'Géraldina', 'Marc', 'Thomas']
  },
  cannes: {
    manager: 'Benoît',
    members: ['Benoît', 'Dolya', 'Marc', 'Thomas']
  },
  paris: {
    manager: 'Martin',
    members: ['Martin', 'Sabrina', 'Quentin', 'Raphael', 'Marc', 'Thomas']
  },
  toulouse: {
    manager: 'Didier',
    members: ['Didier', 'Antoine', 'Jeanne', 'Marc', 'Thomas']
  },
  'graves-sauternais': {
    manager: 'Équipe Graves',
    members: ['Marc', 'Thomas']
  }
};

const ALL_NETWORK_COLLABORATORS = Array.from(
  new Set([
    'Thomas',
    'Marc',
    ...Object.values(STORE_TEAMS).flatMap((t) => t.members)
  ])
);

const ORDER_CHECKLISTS = {
  Commande: [
    { key: 'ordered', label: 'Commande passée au fournisseur' },
    { key: 'confirmed', label: 'Confirmation / délai fournisseur reçu' },
    { key: 'supplier_followup', label: 'Relance fournisseur (si délai dépassé)' },
    { key: 'received_checked', label: 'Matériel réceptionné & contrôlé' },
    { key: 'client_notified', label: 'Client prévenu (SMS / E-mail / Tél)' }
  ],
  SAV: [
    { key: 'rma_opened', label: 'Dossier / RMA ouvert chez le fournisseur' },
    { key: 'shipped', label: 'Produit expédié au SAV' },
    { key: 'returned_checked', label: 'Retour atelier reçu & vérifié' },
    { key: 'client_notified', label: 'Client prévenu pour retrait' }
  ],
  'Devis client': [
    { key: 'quote_sent', label: 'Devis remis / envoyé au client' },
    { key: 'quote_followup_5d', label: 'Relance client J+5 effectuée' }
  ]
};

const FITTING_SLOTS = ['10:00', '11:00', '12:00', '14:00', '15:00', '16:00', '17:00', '18:00'];

const FITTING_TYPES = [
  'Fitting Driver & Bois de parcours (45 min)',
  'Fitting Série de fers (1h)',
  'Fitting Wedges & Petit jeu (45 min)',
  'Fitting Putter (45 min)',
  'Fitting Sac Complet TrackMan (1h30)'
];

const BAG_COMPARTMENTS = [
  'Driver',
  'Bois de parcours',
  'Hybride',
  'Série de fers',
  'Wedges',
  'Putter',
  'Sac complet'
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

const CLUB_BRANDS = [
  'Ben Hogan',
  'Bettinardi',
  'Callaway',
  'Cleveland',
  'Cobra',
  'Evnroll',
  'Honma',
  'L.A.B. Golf',
  'LA Golf',
  'MacGregor',
  'Mizuno',
  'Odyssey',
  'Ping',
  'Scotty Cameron',
  'Srixon',
  'TaylorMade',
  'Titleist',
  'Wilson',
  'XXIO'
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
  { id: 'bordeaux', city: 'Bordeaux', label: 'US Golf Bordeaux (Benjamin)', email: 'bordeaux@usgolf.fr' },
  { id: 'paris', city: 'Paris', label: 'US Golf Paris (Martin)', email: 'paris@usgolf.fr' },
  { id: 'cannes', city: 'Cannes', label: 'US Golf Cannes (Benoît)', email: 'cannes@usgolf.fr' },
  { id: 'toulouse', city: 'Toulouse', label: 'US Golf Toulouse (Didier)', email: 'toulouse@usgolf.fr' },
  { id: 'lyon', city: 'Lyon', label: 'US Golf Lyon (Valérie)', email: 'lyon@usgolf.fr' },
  { id: 'graves', city: 'Graves', label: 'ProShop Graves & Sauternais', email: 'graves@usgolf.fr' },
  { id: 'direction', city: 'Direction', label: 'Direction France (Thomas)', email: 'direction@usgolf.fr', isDirector: true }
];

const NETWORK_STORES = [
  { id: 'bordeaux', name: 'US Golf Bordeaux', city: 'Bordeaux', pin_code: '2026' },
  { id: 'paris', name: 'US Golf Paris', city: 'Paris', pin_code: '2026' },
  { id: 'cannes', name: 'US Golf Cannes', city: 'Cannes', pin_code: '2026' },
  { id: 'toulouse', name: 'US Golf Toulouse', city: 'Toulouse', pin_code: '2026' },
  { id: 'lyon', name: 'US Golf Lyon', city: 'Lyon', pin_code: '2026' },
  { id: 'graves-sauternais', name: 'ProShop Graves & Sauternais', city: 'Graves', pin_code: '2026' }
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

export default function App() {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [stores, setStores] = useState([]);
  const [selectedStoreId, setSelectedStoreId] = useState('ALL');

  const [loginEmail, setLoginEmail] = useState('bordeaux@usgolf.fr');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [sbUrlInput, setSbUrlInput] = useState(() => getSavedSupabaseConfig().url);
  const [sbAnonKeyInput, setSbAnonKeyInput] = useState(() => getSavedSupabaseConfig().anonKey);
  const [showSbConfig, setShowSbConfig] = useState(() => !getSavedSupabaseConfig().anonKey);

  const [authView, setAuthView] = useState('login');
  const [resetEmail, setResetEmail] = useState('');
  const [resetSent, setResetSent] = useState(false);
  const [recoveryToken, setRecoveryToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [resetStatusMsg, setResetStatusMsg] = useState('');

  useEffect(() => {
    try {
      const hash = window.location.hash || '';
      if (hash.includes('type=recovery') && hash.includes('access_token=')) {
        const params = new URLSearchParams(hash.replace(/^#/, ''));
        const token = params.get('access_token');
        if (token) {
          setRecoveryToken(token);
          setAuthView('reset');
        }
      }
    } catch {
      // Ignorer
    }
  }, []);

  const handleRequestPasswordReset = async (e) => {
    e.preventDefault();
    setLoginError('');
    setResetStatusMsg('');
    if (!resetEmail.trim()) {
      setLoginError('Veuillez saisir votre adresse e-mail magasin.');
      return;
    }
    setAuthLoading(true);
    const redirectTo = `${window.location.origin}${window.location.pathname}`;
    const { error } = await supabase.auth.resetPasswordForEmail(resetEmail.trim(), { redirectTo });
    setAuthLoading(false);
    if (error) {
      setLoginError(error.message);
      return;
    }
    setResetSent(true);
    setResetStatusMsg(`Un lien de réinitialisation a été envoyé à ${resetEmail.trim()}. Vérifiez votre boîte mail (et les spams).`);
  };

  const handleUpdatePassword = async (e) => {
    e.preventDefault();
    setLoginError('');
    setResetStatusMsg('');
    if (newPassword.length < 6) {
      setLoginError('Le mot de passe doit contenir au moins 6 caractères.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setLoginError('Les deux mots de passe ne correspondent pas.');
      return;
    }
    setAuthLoading(true);
    const { error } = await supabase.auth.updateUser({ password: newPassword }, recoveryToken);
    setAuthLoading(false);
    if (error) {
      setLoginError(error.message);
      return;
    }
    try {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    } catch {
      // Ignorer
    }
    setRecoveryToken('');
    setNewPassword('');
    setConfirmNewPassword('');
    setLoginPassword('');
    setAuthView('login');
    notify('Mot de passe mis à jour avec succès ! Vous pouvez vous connecter.');
  };

  const [clientSearch, setClientSearch] = useState('');
  const [onlyWithEmail, setOnlyWithEmail] = useState(false);
  const [hubspotWebhookUrl, setHubspotWebhookUrl] = useState(
    () => localStorage.getItem('usgolf_hubspot_webhook') || ''
  );
  const [syncingHubspot, setSyncingHubspot] = useState(false);

  const [consignmentSearch, setConsignmentSearch] = useState('');
  const [consignmentStatusFilter, setConsignmentStatusFilter] = useState('Actifs');
  const [editingConsignment, setEditingConsignment] = useState(null);
  const [isNewConsignment, setIsNewConsignment] = useState(false);

  const [storeCreditUsages, setStoreCreditUsages] = useState(() => {
    try {
      const saved = localStorage.getItem('usgolf_store_credit_usages');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [creditModalClient, setCreditModalClient] = useState(null);
  const [creditDebitEur, setCreditDebitEur] = useState('');
  const [creditDebitNote, setCreditDebitNote] = useState('');

  const [orderFollowups, setOrderFollowups] = useState({});
  const [showNotifPanel, setShowNotifPanel] = useState(false);
  const [onlyOrderAlerts, setOnlyOrderAlerts] = useState(false);

  const [orders, setOrders] = useState([]);
  const [fittings, setFittings] = useState([]);
  const [consignments, setConsignments] = useState([]);
  const [loans, setLoans] = useState([]);
  const [transfers, setTransfers] = useState([]);
  const [loadingData, setLoadingData] = useState(false);
  const [dbError, setDbError] = useState('');

  const [activeTab, setActiveTab] = useState('orders');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('Actifs');
  const [kindFilter, setKindFilter] = useState('Tous');
  const [categoryFilter, setCategoryFilter] = useState('Toutes');
  const [collaboratorFilter, setCollaboratorFilter] = useState('Tous');

  const [customSuppliers, setCustomSuppliers] = useState(() => {
    try {
      const saved = localStorage.getItem('usgolf_custom_suppliers');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [isAddingSupplier, setIsAddingSupplier] = useState(false);
  const [newSupplierInput, setNewSupplierInput] = useState('');
  const [supplierEmails, setSupplierEmails] = useState(() => {
    try {
      const saved = localStorage.getItem('usgolf_supplier_emails');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });
  const [supplierEmailModal, setSupplierEmailModal] = useState(null);

  const [fittingViewMode, setFittingViewMode] = useState('calendar');
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [fittingKindFilter, setFittingKindFilter] = useState('Tous');

  const [isPublicBookingView, setIsPublicBookingView] = useState(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      return params.get('booking') === '1';
    } catch {
      return false;
    }
  });
  const [publicTab, setPublicTab] = useState('book');
  const [publicBookingsCache, setPublicBookingsCache] = useState([]);
  const [loadingPublicSlots, setLoadingPublicSlots] = useState(false);
  const [publicBookingConfirmed, setPublicBookingConfirmed] = useState(null);
  const [showFittingPricingModal, setShowFittingPricingModal] = useState(false);
  const [storeFittingPolicies, setStoreFittingPolicies] = useState(() => {
    try {
      const saved = localStorage.getItem('usgolf_store_fitting_policies');
      return saved ? JSON.parse(saved) : DEFAULT_STORE_FITTING_POLICIES;
    } catch {
      return DEFAULT_STORE_FITTING_POLICIES;
    }
  });
  const [publicForm, setPublicForm] = useState(() => {
    let presetStore = 'bordeaux';
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('store')) presetStore = params.get('store');
    } catch {
      // Ignorer
    }
    return {
      store_id: presetStore,
      date: new Date().toISOString().slice(0, 10),
      time_slot: '',
      club_type: FITTING_TYPES[0],
      brands: ['Ping'],
      handicap: '',
      handedness: 'Droitier',
      client: '',
      phone: '',
      email: '',
      notes: ''
    };
  });
  const [manageEmail, setManageEmail] = useState('');
  const [managePhone, setManagePhone] = useState('');
  const [manageResults, setManageResults] = useState([]);
  const [manageSearched, setManageSearched] = useState(false);
  const [manageLoading, setManageLoading] = useState(false);
  const [reschedulingBooking, setReschedulingBooking] = useState(null);
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [rescheduleSlot, setRescheduleSlot] = useState('');

  const [loanSearch, setLoanSearch] = useState('');
  const [loanStatusFilter, setLoanStatusFilter] = useState('Actifs');
  const [editingLoan, setEditingLoan] = useState(null);
  const [isNewLoan, setIsNewLoan] = useState(false);

  const [transferSearch, setTransferSearch] = useState('');
  const [transferStatusFilter, setTransferStatusFilter] = useState('Actifs');
  const [editingTransfer, setEditingTransfer] = useState(null);
  const [isNewTransfer, setIsNewTransfer] = useState(false);

  const [printDoc, setPrintDoc] = useState(null);
  const [editingOrder, setEditingOrder] = useState(null);
  const [isNewOrder, setIsNewOrder] = useState(false);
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

  const notify = useCallback((message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3600);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('usgolf_operator', operatorName);
    } catch {
      // Ignorer
    }
  }, [operatorName]);

  const availableSuppliers = useMemo(() => {
    const merged = [...DEFAULT_SUPPLIERS, ...customSuppliers];
    return Array.from(new Set(merged));
  }, [customSuppliers]);

  const activeStoreScopeId = useMemo(() => {
    if (!profile) return 'bordeaux';
    if (profile.role === 'director') {
      return selectedStoreId !== 'ALL' ? selectedStoreId : 'ALL';
    }
    return profile.store_id;
  }, [profile, selectedStoreId]);

  const knownCollaborators = useMemo(() => {
    const baseList =
      activeStoreScopeId === 'ALL'
        ? ALL_NETWORK_COLLABORATORS
        : STORE_TEAMS[activeStoreScopeId]?.members || ALL_NETWORK_COLLABORATORS;
    const set = new Set(baseList);
    if (operatorName.trim()) set.add(operatorName.trim());
    orders.forEach((o) => {
      if (activeStoreScopeId !== 'ALL' && o.store_id !== activeStoreScopeId) return;
      if (o.updated_by && o.updated_by.trim()) set.add(o.updated_by.trim());
    });
    fittings.forEach((f) => {
      if (activeStoreScopeId !== 'ALL' && f.store_id !== activeStoreScopeId) return;
      if (f.fitter && f.fitter.trim()) set.add(f.fitter.trim());
    });
    consignments.forEach((c) => {
      if (activeStoreScopeId !== 'ALL' && c.store_id !== activeStoreScopeId) return;
      if (c.updated_by && c.updated_by.trim()) set.add(c.updated_by.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'fr'));
  }, [activeStoreScopeId, operatorName, orders, fittings, consignments]);

  const loadPublicAvailability = useCallback(async () => {
    setLoadingPublicSlots(true);
    try {
      const { url, anonKey } = getSavedSupabaseConfig();
      if (url && anonKey) {
        const res = await fetch(`${url}/rest/v1/fittings?select=id,store_id,date,time_slot,status,event_kind`, {
          headers: { apikey: anonKey, Authorization: `Bearer ${anonKey}` }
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
      // Ignorer
    }
    setPublicBookingsCache([]);
    setLoadingPublicSlots(false);
  }, []);

  useEffect(() => {
    if (isPublicBookingView) loadPublicAvailability();
  }, [isPublicBookingView, loadPublicAvailability]);

  const publicAvailableSlots = useMemo(() => {
    const allBookings = [...fittings, ...publicBookingsCache];
    const dayBookings = allBookings.filter(
      (b) => b.store_id === publicForm.store_id && b.date === publicForm.date && b.status !== 'Annulé'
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
      isPaid: false, priceEur: 0, deductible: true, paymentUrl: ''
    };
    const priceLabel = activePolicy.isPaid
      ? `Séance ${activePolicy.priceEur} €${activePolicy.deductible ? ' (déductible achat)' : ''} · ${
          activePolicy.paymentUrl ? 'Paiement en ligne Stripe' : 'Règlement en magasin'
        }`
      : 'Séance offerte';
    const selectedBrandsLabel =
      Array.isArray(publicForm.brands) && publicForm.brands.length > 0
        ? publicForm.brands.join(', ')
        : publicForm.brand || 'Aucune préférence';
    const clubTypeWithBrand = [selectedBrandsLabel, publicForm.club_type].filter(Boolean).join(' · ');
    const playerProfile = [
      publicForm.handedness ? `Latéralité : ${publicForm.handedness}` : '',
      publicForm.handicap ? `Index : ${publicForm.handicap}` : ''
    ].filter(Boolean).join(' · ');
    const metaHeader = `[Réservation en ligne · ${priceLabel}${clubTypeWithBrand ? ` · ${clubTypeWithBrand}` : ''}${playerProfile ? ` · ${playerProfile}` : ''}]`;
    const payload = {
      store_id: publicForm.store_id,
      event_kind: 'fitting',
      date: publicForm.date,
      time_slot: publicForm.time_slot,
      fitter: 'Réservation Web',
      client: publicForm.client.trim().toUpperCase(),
      phone: publicForm.phone.trim(),
      email: publicForm.email.trim(),
      status: 'Prévu',
      notes: `${metaHeader}${publicForm.notes ? `\n${publicForm.notes.trim()}` : ''}`
    };

    let lastErr = null;
    for (let attempt = 0; attempt < 5; attempt++) {
      const res = await supabase.from('fittings').insert(payload);
      if (!res.error) {
        lastErr = null;
        break;
      }
      lastErr = res.error;
      const missingMatch = String(res.error.message || '').match(/Could not find the '([^']+)' column/);
      if (missingMatch && missingMatch[1] && Object.prototype.hasOwnProperty.call(payload, missingMatch[1])) {
        delete payload[missingMatch[1]];
        continue;
      }
      break;
    }

    if (lastErr) {
      const msg = String(lastErr.message || '');
      if (msg.toLowerCase().includes('permission denied')) {
        notify("Impossible d'enregistrer : droits d'écriture manquants sur la table 'fittings' dans Supabase (voir requête SQL RLS).", 'error');
      } else {
        notify(`Impossible d'enregistrer le créneau : ${msg}`, 'error');
      }
      return;
    }
    const createdItem = {
      ...payload,
      id: `web-fit-${Date.now()}`,
      club_type: publicForm.club_type,
      brand: selectedBrandsLabel,
      handedness: publicForm.handedness,
      handicap: publicForm.handicap,
      policy: activePolicy
    };
    setFittings((prev) => [createdItem, ...prev]);
    setPublicBookingsCache((prev) => [createdItem, ...prev]);
    setPublicBookingConfirmed(createdItem);
  };

  const handleFindClientBookings = async (e) => {
    e.preventDefault();
    const emailClean = manageEmail.trim().toLowerCase();
    const phoneDigits = managePhone.replace(/\D/g, '');
    if (!emailClean) {
      notify('Veuillez saisir votre adresse e-mail.', 'error');
      return;
    }
    setManageLoading(true);
    setManageSearched(true);
    try {
      const { url, anonKey } = getSavedSupabaseConfig();
      let rows = [];
      if (url && anonKey) {
        const res = await fetch(
          `${url}/rest/v1/fittings?select=id,store_id,date,time_slot,club_type,brand,client,phone,email,status,event_kind&email=ilike.${encodeURIComponent(emailClean)}&order=date.asc`,
          { headers: { apikey: anonKey, Authorization: `Bearer ${anonKey}` } }
        );
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data)) rows = data;
        }
      }
      if (rows.length === 0 && fittings.length > 0) {
        rows = fittings.filter((f) => (f.email || '').trim().toLowerCase() === emailClean);
      }
      if (phoneDigits.length >= 4) {
        const last4 = phoneDigits.slice(-4);
        rows = rows.filter((r) => (r.phone || '').replace(/\D/g, '').endsWith(last4));
      }
      setManageResults(rows.filter((r) => r.event_kind !== 'demonstration'));
    } catch {
      notify('Impossible de rechercher vos rendez-vous pour le moment.', 'error');
    } finally {
      setManageLoading(false);
    }
  };

  const handleCancelClientBooking = async (booking) => {
    const { error } = await supabase.from('fittings').update({ status: 'Annulé' }).eq('id', booking.id);
    if (error) {
      notify(`Impossible d'annuler le rendez-vous : ${error.message}`, 'error');
      return;
    }
    setManageResults((prev) => prev.map((b) => (b.id === booking.id ? { ...b, status: 'Annulé' } : b)));
    setFittings((prev) => prev.map((b) => (b.id === booking.id ? { ...b, status: 'Annulé' } : b)));
    setPublicBookingsCache((prev) => prev.map((b) => (b.id === booking.id ? { ...b, status: 'Annulé' } : b)));
    notify('Votre rendez-vous a bien été annulé.');
  };

  const handleConfirmReschedule = async (e) => {
    e.preventDefault();
    if (!reschedulingBooking || !rescheduleDate || !rescheduleSlot) {
      notify('Veuillez choisir une nouvelle date et un nouveau créneau.', 'error');
      return;
    }
    const { error } = await supabase
      .from('fittings')
      .update({ date: rescheduleDate, time_slot: rescheduleSlot, status: 'Prévu' })
      .eq('id', reschedulingBooking.id);
    if (error) {
      notify(`Impossible de déplacer le rendez-vous : ${error.message}`, 'error');
      return;
    }
    const updated = { ...reschedulingBooking, date: rescheduleDate, time_slot: rescheduleSlot, status: 'Prévu' };
    setManageResults((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
    setFittings((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
    setPublicBookingsCache((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
    setReschedulingBooking(null);
    setRescheduleDate('');
    setRescheduleSlot('');
    notify('Votre rendez-vous a bien été déplacé.');
  };

  const refreshBusinessData = useCallback(async () => {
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

      const credRes = await supabase.from('store_credits').select('*').order('created_at', { ascending: false });
      if (!credRes.error && Array.isArray(credRes.data)) {
        const mappedCredits = credRes.data.map((r) => ({
          id: r.id,
          client: r.client,
          amountCents: Number(r.amount_cents) || 0,
          note: r.note || 'Utilisation crédit magasin',
          date: r.date || (r.created_at ? String(r.created_at).slice(0, 10) : ''),
          by: r.updated_by || 'Équipe'
        }));
        setStoreCreditUsages(mappedCredits);
        try {
          localStorage.setItem('usgolf_store_credit_usages', JSON.stringify(mappedCredits));
        } catch {
          // Ignorer
        }
      }

      const settingsRes = await supabase.from('app_settings').select('*');
      if (!settingsRes.error && Array.isArray(settingsRes.data)) {
        settingsRes.data.forEach((row) => {
          if (!row?.key || row.value === undefined || row.value === null) return;
          if (row.key === 'custom_suppliers' && Array.isArray(row.value)) {
            setCustomSuppliers(row.value);
          } else if (row.key === 'supplier_emails' && typeof row.value === 'object') {
            setSupplierEmails(row.value);
          } else if (row.key === 'store_fitting_policies' && typeof row.value === 'object') {
            setStoreFittingPolicies(row.value);
          } else if (row.key === 'hubspot_webhook_url' && typeof row.value === 'string') {
            setHubspotWebhookUrl(row.value);
          } else if (row.key === 'order_followups' && typeof row.value === 'object') {
            setOrderFollowups(row.value);
          }
        });
      }
    } catch (err) {
      setDbError(err?.message || 'Erreur réseau lors de la synchronisation.');
    } finally {
      setLoadingData(false);
    }
  }, []);

  const saveSharedSetting = useCallback(async (key, value) => {
    const { url, anonKey } = getSavedSupabaseConfig();
    if (!url || !anonKey) return;
    try {
      const existing = await supabase.from('app_settings').select('key').eq('key', key).single();
      if (!existing.error && existing.data) {
        await supabase.from('app_settings').update({ value, updated_at: new Date().toISOString() }).eq('key', key);
      } else {
        await supabase.from('app_settings').insert({ key, value, updated_at: new Date().toISOString() });
      }
    } catch {
      // Ignorer
    }
  }, []);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError('');
    setAuthLoading(true);
    try {
      localStorage.setItem('usgolf_sb_url', sbUrlInput.trim());
      localStorage.setItem('usgolf_sb_anon_key', sbAnonKeyInput.trim());
    } catch {
      // Ignorer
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

    setSession(data.session);
    setProfile(profRes.data);
    setStores(Array.isArray(storesRes.data) && storesRes.data.length > 0 ? storesRes.data : NETWORK_STORES);
    setSelectedStoreId(profRes.data.role === 'director' ? 'ALL' : profRes.data.store_id);
    setAuthLoading(false);
    await refreshBusinessData();
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setSession(null);
    setProfile(null);
    setOrders([]);
    setFittings([]);
    setConsignments([]);
    setLoans([]);
    setTransfers([]);
    setStores([]);
  };

  const activeStoreObject = useMemo(() => {
    const id = profile?.role === 'director' ? selectedStoreId : profile?.store_id;
    return stores.find((s) => s.id === id) || null;
  }, [stores, profile, selectedStoreId]);

  const scopedOrders = useMemo(() => {
    if (!profile) return [];
    if (profile.role === 'director') {
      return selectedStoreId === 'ALL' ? orders : orders.filter((o) => o.store_id === selectedStoreId);
    }
    return orders.filter((o) => o.store_id === profile.store_id);
  }, [orders, profile, selectedStoreId]);

  const scopedFittings = useMemo(() => {
    if (!profile) return [];
    if (profile.role === 'director') {
      return selectedStoreId === 'ALL' ? fittings : fittings.filter((f) => f.store_id === selectedStoreId);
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
      if (o.status !== 'Remise au client') activeCount += 1;
      if ((o.status === 'Reçue' || o.status === 'Client prévenu') && due > 0) receivedUnpaidCents += due;
    });

    return {
      totalCents,
      depositCents,
      remainingCents: Math.max(0, totalCents - depositCents),
      activeCount,
      receivedUnpaidCents
    };
  }, [scopedOrders]);

  const orderNotifications = useMemo(() => {
    const todayIso = new Date().toISOString().slice(0, 10);
    const nowMs = Date.now();
    const list = [];

    scopedOrders.forEach((o) => {
      if (o.status === 'Remise au client' || o.status === 'Annulée') return;
      const fu = orderFollowups[o.id] || {};
      const orderDateMs = o.date ? new Date(o.date).getTime() : nowMs;
      const daysOld = Math.max(0, Math.floor((nowMs - orderDateMs) / (1000 * 60 * 60 * 24)));

      if (fu.remindDate && fu.remindDate <= todayIso) {
        list.push({
          id: `${o.id}-remind`,
          order: o,
          level: fu.remindDate < todayIso ? 'danger' : 'warning',
          badge: fu.remindDate < todayIso ? `Rappel dépassé (${fu.remindDate})` : "Rappel aujourd'hui",
          message: fu.remindNote || `Suivi planifié pour ${o.client}`
        });
        return;
      }

      if (o.kind === 'Devis client' && daysOld >= 5 && !fu.checks?.quote_followup_5d) {
        list.push({
          id: `${o.id}-quote5d`,
          order: o,
          level: 'warning',
          badge: `Devis J+${daysOld}`,
          message: `Relancer ${o.client} (devis remis il y a ${daysOld} jours)`
        });
      } else if (o.status === 'À commander' && daysOld >= 1) {
        list.push({
          id: `${o.id}-toorder`,
          order: o,
          level: 'danger',
          badge: `À commander (+${daysOld}j)`,
          message: `${o.product} en attente de passage fournisseur`
        });
      } else if (o.status === 'En reliquat' && daysOld >= 7) {
        list.push({
          id: `${o.id}-backorder`,
          order: o,
          level: 'warning',
          badge: `Reliquat J+${daysOld}`,
          message: `Relancer ${o.supplier} pour délai`
        });
      } else if (o.status === 'Reçue' && (o.client || '').toUpperCase() !== 'STOCK MAGASIN') {
        list.push({
          id: `${o.id}-received`,
          order: o,
          level: 'info',
          badge: 'Reçue à remettre',
          message: `Prévenir ${o.client} pour retrait`
        });
      }
    });

    return list;
  }, [scopedOrders, orderFollowups]);

  const filteredOrders = useMemo(() => {
    const alertedOrderIds = new Set(orderNotifications.map((n) => n.order.id));
    return scopedOrders.filter((o) => {
      if (onlyOrderAlerts && !alertedOrderIds.has(o.id)) return false;
      if (statusFilter === 'Actifs' && (o.status === 'Remise au client' || o.status === 'Annulée')) return false;
      if (statusFilter !== 'Tous' && statusFilter !== 'Actifs' && o.status !== statusFilter) return false;
      if (kindFilter !== 'Tous' && o.kind !== kindFilter) return false;
      if (categoryFilter !== 'Toutes' && o.category !== categoryFilter) return false;
      if (collaboratorFilter !== 'Tous' && (o.updated_by || '').trim() !== collaboratorFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          (o.client || '').toLowerCase().includes(q) ||
          (o.product || '').toLowerCase().includes(q) ||
          (o.supplier || '').toLowerCase().includes(q) ||
          (o.phone || '').toLowerCase().includes(q) ||
          (o.updated_by || '').toLowerCase().includes(q) ||
          (Array.isArray(o.items) && o.items[0]?.ean && String(o.items[0].ean).toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [scopedOrders, orderNotifications, onlyOrderAlerts, statusFilter, kindFilter, categoryFilter, collaboratorFilter, searchQuery]);

  const relancesList = useMemo(
    () =>
      scopedOrders.filter(
        (o) =>
          (o.status === 'Reçue' || o.status === 'Client prévenu') &&
          (o.client || '').toUpperCase() !== 'STOCK MAGASIN'
      ),
    [scopedOrders]
  );

  const scopedConsignments = useMemo(() => {
    if (!profile) return [];
    if (profile.role === 'director') {
      return selectedStoreId === 'ALL' ? consignments : consignments.filter((c) => c.store_id === selectedStoreId);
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
        name, email: '', phone: '', storeName: stName,
        ordersCount: 0, fittingsCount: 0, consignmentsCount: 0, totalSpentCents: 0
      };
      if (o.email && !existing.email) existing.email = o.email.trim();
      if (o.phone && !existing.phone) existing.phone = o.phone.trim();
      existing.ordersCount += 1;
      if (o.status !== 'Annulée' && o.kind !== 'Devis client') existing.totalSpentCents += Number(o.total) || 0;
      map.set(name, existing);
    });
    scopedFittings.forEach((f) => {
      if (f.event_kind === 'demonstration') return;
      const name = (f.client || '').trim().toUpperCase();
      if (!name) return;
      const stName = stores.find((s) => s.id === f.store_id)?.name || f.store_id;
      const existing = map.get(name) || {
        name, email: '', phone: '', storeName: stName,
        ordersCount: 0, fittingsCount: 0, consignmentsCount: 0, totalSpentCents: 0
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
        name, email: '', phone: '', storeName: stName,
        ordersCount: 0, fittingsCount: 0, consignmentsCount: 0, totalSpentCents: 0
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
        return c.name.toLowerCase().includes(q) || c.email.toLowerCase().includes(q) || c.phone.toLowerCase().includes(q);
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
      const activeOrders = stOrders.filter((o) => o.status !== 'Remise au client').length;
      const receivedUnpaidCents = stOrders
        .filter((o) => o.status === 'Reçue' || o.status === 'Client prévenu')
        .reduce((acc, o) => acc + Math.max(0, (Number(o.total) || 0) - (Number(o.deposit) || 0)), 0);
      const convertedFittings = stFittings.filter((f) => f.status === 'Converti en commande').length;
      const conversionRate = stFittings.length > 0 ? Math.round((convertedFittings / stFittings.length) * 100) : 0;

      return {
        ...st,
        managerName: STORE_TEAMS[st.id]?.manager || 'Équipe',
        totalCents,
        depositCents,
        activeOrders,
        receivedUnpaidCents,
        fittingsCount: stFittings.length,
        convertedFittings,
        conversionRate
      };
    });
  }, [stores, orders, fittings]);

  const openCreateOrder = () => {
    const defaultStore =
      profile?.role === 'director'
        ? selectedStoreId !== 'ALL' ? selectedStoreId : 'bordeaux'
        : profile?.store_id;
    setIsNewOrder(true);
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
      updated_by: operatorName.trim() || STORE_TEAMS[defaultStore]?.manager || '',
      items: [{ name: '', qty: 1, status: 'À commander', ean: '', fit: { shaft: '', flex: '', length: '', grip: '' } }]
    });
  };

  const openEditOrder = (order) => {
    setIsNewOrder(false);
    setIsAddingSupplier(false);
    const fu = orderFollowups[order.id] || {};
    setEditingOrder({
      ...order,
      totalEur: ((Number(order.total) || 0) / 100).toFixed(2),
      depositEur: ((Number(order.deposit) || 0) / 100).toFixed(2),
      updated_by: order.updated_by || operatorName.trim() || '',
      items: Array.isArray(order.items) ? order.items : [],
      followupChecks: fu.checks || {},
      followupRemindDate: fu.remindDate || '',
      followupRemindNote: fu.remindNote || ''
    });
  };

  const handleDuplicateOrder = (order) => {
    const defaultStore =
      profile?.role === 'director'
        ? selectedStoreId !== 'ALL' ? selectedStoreId : order.store_id || 'bordeaux'
        : profile?.store_id;
    setIsNewOrder(true);
    setIsAddingSupplier(false);
    setEditingOrder({
      store_id: defaultStore,
      date: new Date().toISOString().slice(0, 10),
      kind: order.kind || 'Commande',
      category: order.category || 'Club',
      supplier: order.supplier || 'Ping',
      client: order.client || '',
      phone: order.phone || '',
      email: order.email || '',
      product: order.product || '',
      totalEur: ((Number(order.total) || 0) / 100).toFixed(2),
      depositEur: '0.00',
      status: 'À commander',
      due: '',
      notes: order.notes || '',
      updated_by: operatorName.trim() || order.updated_by || '',
      items: Array.isArray(order.items)
        ? order.items.map((it) => ({ ...it, status: 'À commander' }))
        : [{ name: '', qty: 1, status: 'À commander', ean: '', fit: { shaft: '', flex: '', length: '', grip: '' } }],
      followupChecks: {},
      followupRemindDate: '',
      followupRemindNote: ''
    });
    notify(`Commande de ${order.client} dupliquée (prête à enregistrer).`);
  };

  const handleSaveOrder = async (e) => {
    e.preventDefault();
    if (!editingOrder?.client?.trim() || !editingOrder?.product?.trim()) {
      notify('Veuillez saisir le nom du client et le produit.', 'error');
      return;
    }
    const actor = (editingOrder.updated_by || operatorName || profile?.full_name || 'Équipe').trim();

    let mergedNotes = (editingOrder.notes || '').trim();
    if (editingOrder.followupRemindDate || editingOrder.followupRemindNote) {
      const remindTag = `[Rappel ${editingOrder.followupRemindDate || new Date().toISOString().slice(0, 10)}]${
        editingOrder.followupRemindNote ? ` ${editingOrder.followupRemindNote.trim()}` : ''
      }`;
      if (!mergedNotes.includes(remindTag)) {
        mergedNotes = mergedNotes ? `${mergedNotes}\n${remindTag}` : remindTag;
      }
    }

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
      notes: mergedNotes,
      items: editingOrder.items || [],
      updated_by: actor
    };

    let savedOrderId = editingOrder.id;
    if (isNewOrder) {
      const { data: insData, error } = await supabase.from('orders').insert(payload);
      if (error) {
        notify(`Erreur Supabase : ${error.message}`, 'error');
        return;
      }
      if (Array.isArray(insData) && insData[0]?.id) savedOrderId = insData[0].id;
    } else {
      const { error } = await supabase.from('orders').update(payload).eq('id', editingOrder.id);
      if (error) {
        notify(`Erreur Supabase : ${error.message}`, 'error');
        return;
      }
    }

    if (savedOrderId && (editingOrder.followupChecks || editingOrder.followupRemindDate || editingOrder.followupRemindNote)) {
      const nextFollowups = {
        ...orderFollowups,
        [savedOrderId]: {
          checks: editingOrder.followupChecks || {},
          remindDate: editingOrder.followupRemindDate || '',
          remindNote: editingOrder.followupRemindNote || ''
        }
      };
      setOrderFollowups(nextFollowups);
      await saveSharedSetting('order_followups', nextFollowups);
    }

    setEditingOrder(null);
    await refreshBusinessData();
    notify('Tâche synchronisée dans Supabase.');
  };

  const openSupplierEmailDraft = (orderObj) => {
    const supplier = orderObj.supplier || 'Fournisseur';
    const storeName = stores.find((s) => s.id === orderObj.store_id)?.name || activeStoreObject?.name || 'US Golf France';
    const actor = (orderObj.updated_by || operatorName || profile?.full_name || 'Équipe US Golf').trim();
    const firstItem = Array.isArray(orderObj.items) && orderObj.items[0] ? orderObj.items[0] : null;
    const specConfig = CATEGORY_SPEC_CONFIG[orderObj.category] || CATEGORY_SPEC_CONFIG.Club;
    const specLines = firstItem?.fit
      ? specConfig.map((cfg) => (firstItem.fit[cfg.key] ? `- ${cfg.label} : ${firstItem.fit[cfg.key]}` : null)).filter(Boolean)
      : [];
    const eanLine = firstItem?.ean ? `- Code EAN / Réf. interne : ${firstItem.ean}` : null;

    const isSav = orderObj.kind === 'SAV';
    const subject = `${isSav ? 'Demande SAV' : 'Commande'} ${storeName} — ${orderObj.product || 'Matériel'} (Réf. ${orderObj.client || 'Magasin'})`;
    const body = [
      `Bonjour l'équipe ${supplier},`,
      '',
      `Merci de bien vouloir enregistrer la ${isSav ? 'demande de SAV' : 'commande'} suivante pour notre magasin ${storeName} :`,
      '',
      `- Référence client : ${orderObj.client || 'STOCK MAGASIN'}`,
      `- Produit : ${orderObj.product || ''}`,
      eanLine,
      `- Quantité : ${firstItem?.qty || 1}`,
      ...specLines,
      orderObj.notes ? `- Précisions : ${orderObj.notes}` : null,
      '',
      'Merci de nous confirmer la disponibilité ainsi que le délai estimé de livraison.',
      '',
      'Cordialement,',
      `${actor} — ${storeName}`
    ].filter((line) => line !== null).join('\n');

    setSupplierEmailModal({ supplier, to: supplierEmails[supplier] || '', subject, body });
  };

  const handleAddCustomSupplier = () => {
    const clean = newSupplierInput.trim();
    if (!clean) return;
    const updated = Array.from(new Set([...customSuppliers, clean]));
    setCustomSuppliers(updated);
    saveSharedSetting('custom_suppliers', updated);
    if (editingOrder) setEditingOrder({ ...editingOrder, supplier: clean });
    if (editingConsignment) setEditingConsignment({ ...editingConsignment, brand: clean });
    setNewSupplierInput('');
    setIsAddingSupplier(false);
    notify(`Marque / fournisseur "${clean}" ajouté et synchronisé.`);
  };

  const handleQuickMarkNotified = async (order) => {
    const actor = operatorName.trim() || order.updated_by || profile?.full_name || 'Équipe';
    const { error } = await supabase.from('orders').update({ status: 'Client prévenu', updated_by: actor }).eq('id', order.id);
    if (error) {
      notify(`Erreur Supabase : ${error.message}`, 'error');
      return;
    }
    await refreshBusinessData();
    notify(`${order.client} marqué comme prévenu.`);
  };

  const handleQuickSettleAndHandover = async (order) => {
    const actor = operatorName.trim() || order.updated_by || profile?.full_name || 'Équipe';
    const { error } = await supabase.from('orders').update({ deposit: order.total, status: 'Remise au client', updated_by: actor }).eq('id', order.id);
    if (error) {
      notify(`Erreur Supabase : ${error.message}`, 'error');
      return;
    }
    await refreshBusinessData();
    notify(`Dossier ${order.client} soldé et remis.`);
  };

  const handleQuickOrderStatusChange = async (orderId, newStatus) => {
    const actor = operatorName.trim() || profile?.full_name || 'Équipe';
    const { error } = await supabase.from('orders').update({ status: newStatus, updated_by: actor }).eq('id', orderId);
    if (error) {
      notify(`Erreur Supabase : ${error.message}`, 'error');
      return;
    }
    await refreshBusinessData();
    notify(`Statut mis à jour : ${newStatus}`);
  };

  const openCreateFitting = (presetDate = '') => {
    const defaultStore =
      profile?.role === 'director'
        ? selectedStoreId !== 'ALL' ? selectedStoreId : 'bordeaux'
        : profile?.store_id;
    setIsNewFitting(true);
    setEditingFitting({
      store_id: defaultStore,
      event_kind: 'fitting',
      date: presetDate || new Date().toISOString().slice(0, 10),
      time_slot: '10:00',
      fitter: operatorName.trim() || STORE_TEAMS[defaultStore]?.manager || '',
      client: '',
      phone: '',
      email: '',
      brand: 'Ping',
      club_type: 'Série de fers',
      status: 'Prévu',
      notes: '',
      tests: []
    });
  };

  const parseFittingTestsFromNotes = (notesStr) => {
    const text = String(notesStr || '');
    const testsMarker = '--- TESTS EFFECTUÉS ---';
    const demoMarker = '--- PLANNING DÉMO ---';

    let cleanNotes = text;
    let tests = [];
    let demoSlots = [];

    if (cleanNotes.includes(demoMarker)) {
      const idx = cleanNotes.indexOf(demoMarker);
      const demoBlock = cleanNotes.slice(idx + demoMarker.length).trim();
      cleanNotes = cleanNotes.slice(0, idx).trim();
      demoSlots = demoBlock
        .split('\n')
        .map((l) => l.trim())
        .filter((l) => l.startsWith('•'))
        .map((l) => {
          const parts = l.replace(/^•\s*/, '').split(' | ');
          return {
            time: (parts[0] || '').trim(),
            name: (parts[1] || '').trim(),
            phone: (parts[2] || '').trim(),
            email: (parts[3] || '').trim(),
            note: (parts[4] || '').trim()
          };
        });
    }

    if (cleanNotes.includes(testsMarker)) {
      const idx = cleanNotes.indexOf(testsMarker);
      const testsBlock = cleanNotes.slice(idx + testsMarker.length).trim();
      cleanNotes = cleanNotes.slice(0, idx).trim();
      tests = testsBlock
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => line.startsWith('•'))
        .map((line) => {
          const raw = line.replace(/^•\s*/, '');
          const parts = raw.split(' | ');
          const retained = raw.includes('[RETENU]');
          return {
            club: (parts[0] || '').replace('[RETENU]', '').trim(),
            shaft: (parts[1] || '').replace(/^Shaft:\s*/i, '').trim(),
            flex: (parts[2] || '').replace(/^Flex:\s*/i, '').trim(),
            length: (parts[3] || '').replace(/^Long\/Lie:\s*/i, '').trim(),
            grip: (parts[4] || '').replace(/^Grip:\s*/i, '').trim(),
            comment: (parts[5] || '').replace('[RETENU]', '').trim(),
            retained
          };
        });
    }

    return { cleanNotes: cleanNotes.trim(), tests, demoSlots };
  };

  const serializeFittingNotesWithTests = (cleanNotes, tests = [], demoSlots = []) => {
    const sections = [];
    const base = String(cleanNotes || '').trim();
    if (base) sections.push(base);

    const validTests = (tests || []).filter(
      (t) => t.club?.trim() || t.shaft?.trim() || t.flex?.trim() || t.comment?.trim()
    );
    if (validTests.length > 0) {
      const lines = validTests.map((t) => {
        const cols = [
          `${t.retained ? '[RETENU] ' : ''}${t.club || 'Club'}`,
          t.shaft ? `Shaft: ${t.shaft}` : '',
          t.flex ? `Flex: ${t.flex}` : '',
          t.length ? `Long/Lie: ${t.length}` : '',
          t.grip ? `Grip: ${t.grip}` : '',
          t.comment || ''
        ];
        return `• ${cols.join(' | ')}`;
      });
      sections.push(`--- TESTS EFFECTUÉS ---\n${lines.join('\n')}`);
    }

    const validDemoSlots = (demoSlots || []).filter((s) => s.name?.trim());
    if (validDemoSlots.length > 0) {
      const dLines = validDemoSlots.map((s) =>
        `• ${s.time || ''} | ${s.name.trim()} | ${s.phone || ''} | ${s.email || ''} | ${s.note || ''}`
      );
      sections.push(`--- PLANNING DÉMO ---\n${dLines.join('\n')}`);
    }

    return sections.join('\n\n');
  };

  const openEditFitting = (fit) => {
    const parsed = parseFittingTestsFromNotes(fit.notes);
    setIsNewFitting(false);
    setEditingFitting({
      ...fit,
      notes: parsed.cleanNotes,
      tests: parsed.tests,
      demoSlots:
        parsed.demoSlots.length > 0
          ? parsed.demoSlots
          : FITTING_SLOTS.map((time) => ({ time, name: '', phone: '', email: '', note: '' }))
    });
  };

  const handleSaveFitting = async (e) => {
    e.preventDefault();
    if (!editingFitting?.client?.trim()) {
      notify('Le nom du client ou de la journée démo est obligatoire.', 'error');
      return;
    }
    const rawClubType = (editingFitting.club_type || '').trim();
    const rawBrand = (editingFitting.brand || '').trim();
    const clubTypeWithBrand =
      rawBrand && !rawClubType.toLowerCase().includes(rawBrand.toLowerCase())
        ? [rawBrand, rawClubType].filter(Boolean).join(' · ')
        : rawClubType;

    const mergedNotes = serializeFittingNotesWithTests(
      [clubTypeWithBrand ? `[Type : ${clubTypeWithBrand}]` : '', editingFitting.notes || '']
        .filter(Boolean)
        .join('\n'),
      editingFitting.tests,
      editingFitting.demoSlots
    );

    const payload = {
      store_id: editingFitting.store_id,
      event_kind: editingFitting.event_kind,
      date: editingFitting.date,
      time_slot: editingFitting.time_slot || '',
      fitter: (editingFitting.fitter || operatorName || 'Équipe').trim(),
      client: editingFitting.client.trim().toUpperCase(),
      phone: editingFitting.phone || '',
      email: editingFitting.email || '',
      status: editingFitting.status,
      notes: mergedNotes
    };

    let lastError = null;
    for (let attempt = 0; attempt < 5; attempt++) {
      const res = isNewFitting
        ? await supabase.from('fittings').insert(payload)
        : await supabase.from('fittings').update(payload).eq('id', editingFitting.id);
      if (!res.error) {
        lastError = null;
        break;
      }
      lastError = res.error;
      const missingMatch = String(res.error.message || '').match(/Could not find the '([^']+)' column/);
      if (missingMatch && missingMatch[1] && Object.prototype.hasOwnProperty.call(payload, missingMatch[1])) {
        delete payload[missingMatch[1]];
        continue;
      }
      break;
    }

    if (lastError) {
      notify(`Erreur Supabase : ${lastError.message}`, 'error');
      return;
    }
    setEditingFitting(null);
    await refreshBusinessData();
    notify('Rendez-vous fitting synchronisé.');
  };

  const handleConvertFittingToOrder = (fit, targetKind = 'Commande') => {
    const parsed = Array.isArray(fit.tests) ? { cleanNotes: fit.notes || '', tests: fit.tests } : parseFittingTestsFromNotes(fit.notes);
    const retainedTest = parsed.tests.find((t) => t.retained) || parsed.tests[0] || null;
    const mergedNotes = serializeFittingNotesWithTests(parsed.cleanNotes, parsed.tests);
    const productLabel = retainedTest?.club
      ? `${retainedTest.club} (Suite Fitting)`
      : `${fit.club_type || 'Matériel'} ${fit.brand || ''} (Suite Fitting)`;

    setEditingFitting(null);
    setIsNewOrder(true);
    setEditingOrder({
      store_id: fit.store_id,
      date: new Date().toISOString().slice(0, 10),
      kind: targetKind,
      category: 'Club',
      supplier: fit.brand || 'Ping',
      client: fit.client,
      phone: fit.phone || '',
      email: fit.email || '',
      product: productLabel,
      totalEur: '0',
      depositEur: '0',
      status: 'À commander',
      due: '',
      notes: mergedNotes,
      updated_by: fit.fitter || operatorName.trim() || '',
      items: [
        {
          name: retainedTest?.club || fit.club_type || '',
          qty: 1,
          status: 'À commander',
          fit: {
            shaft: retainedTest?.shaft || '',
            flex: retainedTest?.flex || '',
            length: retainedTest?.length || '',
            grip: retainedTest?.grip || ''
          }
        }
      ],
      followupChecks: {},
      followupRemindDate: targetKind === 'Devis client' ? new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10) : '',
      followupRemindNote: targetKind === 'Devis client' ? 'Relance devis client (J+5)' : ''
    });
    setActiveTab('orders');
    notify(`Pré-remplissage du ${targetKind === 'Devis client' ? 'devis client' : 'dossier commande'} depuis le fitting.`);
  };

  const filteredConsignments = useMemo(() => {
    return scopedConsignments.filter((c) => {
      if (consignmentStatusFilter === 'Actifs' && (c.status === 'Reversé / Clôturé' || c.status === 'Restitué')) return false;
      if (consignmentStatusFilter !== 'Tous' && consignmentStatusFilter !== 'Actifs' && c.status !== consignmentStatusFilter) return false;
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
      if (c.status === 'En vitrine') inShopCents += split.salePriceCents;
      else if (c.status === 'Vendu (à reverser)') {
        commissionEarnedCents += split.commissionCents;
        pendingPayoutCents += split.clientPayoutCents;
        nbToPayout += 1;
      } else if (c.status === 'Reversé / Clôturé') {
        commissionEarnedCents += split.commissionCents;
      }
    });
    return { inShopCents, commissionEarnedCents, pendingPayoutCents, nbToPayout };
  }, [scopedConsignments]);

  const getClientCreditSummary = useCallback(
    (clientName) => {
      const normName = String(clientName || '').trim().toUpperCase();
      const items = scopedConsignments.filter((c) => (c.client || '').trim().toUpperCase() === normName);
      let earnedCents = 0;
      items.forEach((c) => {
        if (c.status === 'Vendu (à reverser)' || c.status === 'Reversé / Clôturé') {
          earnedCents += computeConsignmentSplit(c.sale_price).clientPayoutCents;
        }
      });
      const usages = storeCreditUsages.filter((u) => (u.client || '').trim().toUpperCase() === normName);
      const usedCents = usages.reduce((acc, u) => acc + (Number(u.amountCents) || 0), 0);
      return { normName, items, earnedCents, usages, usedCents, balanceCents: Math.max(0, earnedCents - usedCents) };
    },
    [scopedConsignments, storeCreditUsages]
  );

  const handleAddCreditDebit = async (e) => {
    e.preventDefault();
    if (!creditModalClient) return;
    const amountCents = toCents(creditDebitEur);
    if (amountCents <= 0) {
      notify('Veuillez saisir un montant valide à déduire.', 'error');
      return;
    }
    const summary = getClientCreditSummary(creditModalClient);
    if (amountCents > summary.balanceCents) {
      notify('Le montant dépasse le solde disponible sur la cagnotte.', 'error');
      return;
    }
    const actor = operatorName.trim() || profile?.full_name || 'Équipe';
    const todayIso = new Date().toISOString().slice(0, 10);
    const noteText = creditDebitNote.trim() || 'Utilisation crédit magasin';
    const storeIdForCredit =
      profile?.role === 'director' ? (selectedStoreId !== 'ALL' ? selectedStoreId : 'bordeaux') : profile?.store_id;

    const { data: sbData, error: sbErr } = await supabase.from('store_credits').insert({
      store_id: storeIdForCredit,
      client: summary.normName,
      amount_cents: amountCents,
      note: noteText,
      date: todayIso,
      updated_by: actor
    });
    if (sbErr) {
      notify(`Impossible de débiter la cagnotte (Supabase) : ${sbErr.message}`, 'error');
      return;
    }
    const savedId = Array.isArray(sbData) && sbData[0]?.id ? sbData[0].id : `cred-${Date.now()}`;
    const newUsage = { id: savedId, client: summary.normName, amountCents, note: noteText, date: todayIso, by: actor };
    const next = [newUsage, ...storeCreditUsages];
    setStoreCreditUsages(next);
    try {
      localStorage.setItem('usgolf_store_credit_usages', JSON.stringify(next));
    } catch {
      // Ignorer
    }
    setCreditDebitEur('');
    setCreditDebitNote('');
    notify(`Cagnotte de ${summary.normName} débitée de ${formatEur(amountCents)}.`);
  };

  const openCreateConsignment = () => {
    const defaultStore =
      profile?.role === 'director' ? (selectedStoreId !== 'ALL' ? selectedStoreId : 'bordeaux') : profile?.store_id;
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
      updated_by: operatorName.trim() || STORE_TEAMS[defaultStore]?.manager || ''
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
    const { error } = await supabase.from('consignments').update({ status: 'Reversé / Clôturé', updated_by: actor }).eq('id', id);
    if (error) {
      notify(`Erreur Supabase : ${error.message}`, 'error');
      return;
    }
    await refreshBusinessData();
    notify('Reversement client clôturé.');
  };

  const handleQuickConsignmentStatusChange = async (id, newStatus) => {
    const actor = operatorName.trim() || profile?.full_name || 'Équipe';
    const { error } = await supabase.from('consignments').update({ status: newStatus, updated_by: actor }).eq('id', id);
    if (error) {
      notify(`Erreur Supabase : ${error.message}`, 'error');
      return;
    }
    await refreshBusinessData();
    notify(`Statut mis à jour : ${newStatus}`);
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
      return { ...l, computedStatus: isOverdue ? 'En retard' : l.status, isOverdue };
    });
  }, [loans, profile, selectedStoreId]);

  const filteredLoans = useMemo(() => {
    return scopedLoans.filter((l) => {
      if (loanStatusFilter === 'Actifs' && l.computedStatus === 'Restitué') return false;
      if (loanStatusFilter !== 'Tous' && loanStatusFilter !== 'Actifs' && l.computedStatus !== loanStatusFilter) return false;
      if (loanSearch.trim()) {
        const q = loanSearch.toLowerCase();
        return (
          (l.client || '').toLowerCase().includes(q) ||
          (l.product || '').toLowerCase().includes(q) ||
          (l.brand || '').toLowerCase().includes(q) ||
          (l.phone || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [scopedLoans, loanStatusFilter, loanSearch]);

  const activeLoansCount = useMemo(() => scopedLoans.filter((l) => l.computedStatus !== 'Restitué').length, [scopedLoans]);
  const overdueLoansCount = useMemo(() => scopedLoans.filter((l) => l.isOverdue).length, [scopedLoans]);

  const openCreateLoan = () => {
    const defaultStore = profile?.role === 'director' ? (selectedStoreId !== 'ALL' ? selectedStoreId : 'bordeaux') : profile?.store_id;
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
      updated_by: operatorName.trim() || STORE_TEAMS[defaultStore]?.manager || ''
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
    const { error } = await supabase.from('loans').update({ status: 'Restitué', updated_by: actor }).eq('id', loanId);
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
      return selectedStoreId === 'ALL'
        ? transfers
        : transfers.filter((t) => t.from_store_id === selectedStoreId || t.to_store_id === selectedStoreId);
    }
    return transfers.filter((t) => t.from_store_id === profile.store_id || t.to_store_id === profile.store_id);
  }, [transfers, profile, selectedStoreId]);

  const filteredTransfers = useMemo(() => {
    return scopedTransfers.filter((t) => {
      if (transferStatusFilter === 'Actifs' && (t.status === 'Reçu en magasin' || t.status === 'Annulé')) return false;
      if (transferStatusFilter !== 'Tous' && transferStatusFilter !== 'Actifs' && t.status !== transferStatusFilter) return false;
      if (transferSearch.trim()) {
        const q = transferSearch.toLowerCase();
        return (
          (t.product || '').toLowerCase().includes(q) ||
          (t.client || '').toLowerCase().includes(q) ||
          (t.brand || '').toLowerCase().includes(q) ||
          (t.tracking_number || '').toLowerCase().includes(q)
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
    const myStore = profile?.role === 'director' ? (selectedStoreId !== 'ALL' ? selectedStoreId : 'bordeaux') : profile?.store_id;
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
      updated_by: operatorName.trim() || STORE_TEAMS[myStore]?.manager || ''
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
    navigator.clipboard?.writeText(emails.join('; '));
    notify(`${emails.length} adresse(s) e-mail copiée(s).`);
  };

  const handleExportHubspotCsv = () => {
    if (filteredClients.length === 0) {
      notify('Aucun client à exporter sur ce filtre.', 'error');
      return;
    }
    const escapeCsv = (val) => `"${String(val || '').replace(/"/g, '""')}"`;
    const headers = ['Nom Complet', 'E-mail', 'Telephone', 'Magasin US Golf', 'Commandes', 'Fittings', 'Depots-Vente', 'CA Cumule TTC'];
    const rows = filteredClients.map((c) => [
      escapeCsv(c.name), escapeCsv(c.email), escapeCsv(c.phone), escapeCsv(c.storeName),
      c.ordersCount, c.fittingsCount, c.consignmentsCount || 0, ((Number(c.totalSpentCents) || 0) / 100).toFixed(2)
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
      notify('Renseignez l’URL de votre Webhook HubSpot.', 'error');
      return;
    }
    setSyncingHubspot(true);
    try {
      await fetch(hubspotWebhookUrl.trim(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ source: 'us-golf-dashboard', timestamp: new Date().toISOString(), contacts: filteredClients })
      });
      notify(`${filteredClients.length} contact(s) transmis vers HubSpot.`);
    } catch {
      notify('Flux transmis (vérifiez la réponse CORS).');
    }
    setSyncingHubspot(false);
  };

  if (isPublicBookingView) {
    const availableStoresList = stores.length > 0 ? stores : NETWORK_STORES;
    const chosenStore = availableStoresList.find((s) => s.id === publicForm.store_id) || availableStoresList[0];
    const currentStorePolicy = storeFittingPolicies[publicForm.store_id] || { isPaid: false, priceEur: 0, deductible: true, paymentUrl: '' };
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
              <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">Réservation en ligne · US Golf France</p>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-1">{chosenStore?.name}</h1>
            </div>
            <button
              type="button"
              onClick={() => setIsPublicBookingView(false)}
              className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-bold text-white cursor-pointer"
            >
              ← Accès Magasin
            </button>
          </div>
          <div className="p-6 sm:p-8 space-y-6">
            <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
              <button
                type="button"
                onClick={() => { setPublicTab('book'); setPublicBookingConfirmed(null); }}
                className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${publicTab === 'book' ? 'bg-emerald-900 text-white' : 'bg-slate-100 text-slate-700'}`}
              >
                Prendre rendez-vous
              </button>
              <button
                type="button"
                onClick={() => setPublicTab('manage')}
                className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${publicTab === 'manage' ? 'bg-emerald-900 text-white' : 'bg-slate-100 text-slate-700'}`}
              >
                Gérer / Annuler mon RDV
              </button>
            </div>
            {publicTab === 'book' ? (
              publicBookingConfirmed ? (
                <div className="p-6 rounded-2xl bg-emerald-50 border border-emerald-200 text-center space-y-3">
                  <CheckCircle2 className="w-10 h-10 text-emerald-700 mx-auto" />
                  <h2 className="text-xl font-extrabold text-emerald-950">Rendez-vous confirmé !</h2>
                  <p className="text-sm text-emerald-900">
                    Merci <strong>{publicBookingConfirmed.client}</strong>. Votre séance{' '}
                    <strong>{publicBookingConfirmed.club_type}</strong> est réservée le{' '}
                    <strong>{publicBookingConfirmed.date}</strong> à{' '}
                    <strong>{publicBookingConfirmed.time_slot}</strong> chez{' '}
                    <strong>{chosenStore?.name}</strong>.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setPublicBookingConfirmed(null);
                      setPublicForm((prev) => ({
                        ...prev,
                        time_slot: '',
                        client: '',
                        phone: '',
                        email: '',
                        handicap: '',
                        notes: ''
                      }));
                    }}
                    className="mt-2 px-5 py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold cursor-pointer"
                  >
                    Réserver un autre créneau
                  </button>
                </div>
              ) : (
                <form noValidate onSubmit={handlePublicBookingSubmit} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Magasin</label>
                      <select
                        value={publicForm.store_id}
                        onChange={(e) => setPublicForm({ ...publicForm, store_id: e.target.value, time_slot: '' })}
                        className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm bg-white font-semibold"
                      >
                        {availableStoresList.map((st) => (
                          <option key={st.id} value={st.id}>
                            {st.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Date souhaitée</label>
                      <input
                        type="date"
                        value={publicForm.date}
                        onChange={(e) => setPublicForm({ ...publicForm, date: e.target.value, time_slot: '' })}
                        className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase text-slate-600 mb-2">
                      Créneaux disponibles {loadingPublicSlots ? '(actualisation...)' : ''}
                    </label>
                    <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
                      {publicAvailableSlots.map(({ slot, available }) => (
                        <button
                          key={slot}
                          type="button"
                          disabled={!available}
                          onClick={() => setPublicForm({ ...publicForm, time_slot: slot })}
                          className={`py-2 rounded-xl text-xs font-bold border transition ${
                            !available
                              ? 'bg-slate-100 border-slate-200 text-slate-400 line-through cursor-not-allowed'
                              : publicForm.time_slot === slot
                              ? 'bg-emerald-800 border-emerald-900 text-white cursor-pointer'
                              : 'bg-white border-slate-300 text-slate-800 hover:border-emerald-600 cursor-pointer'
                          }`}
                        >
                          {slot}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Type de séance / Compartiment du sac</label>
                      <select
                        value={publicForm.club_type}
                        onChange={(e) => setPublicForm({ ...publicForm, club_type: e.target.value })}
                        className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm bg-white font-semibold"
                      >
                        <optgroup label="Formats de séance TrackMan">
                          {FITTING_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                        </optgroup>
                        <optgroup label="Compartiments du sac">
                          {BAG_COMPARTMENTS.map((comp) => <option key={comp} value={comp}>{comp}</option>)}
                        </optgroup>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold uppercase text-slate-600 mb-1.5">
                        Marque(s) de clubs souhaitée(s) (choix multiple)
                      </label>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {CLUB_BRANDS.map((sup) => {
                          const checked = Array.isArray(publicForm.brands) && publicForm.brands.includes(sup);
                          return (
                            <label
                              key={sup}
                              className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer transition ${
                                checked
                                  ? 'bg-emerald-50 border-emerald-500 text-emerald-950'
                                  : 'bg-white border-slate-300 text-slate-700 hover:border-emerald-400'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) => {
                                  const current = Array.isArray(publicForm.brands) ? publicForm.brands : [];
                                  const next = e.target.checked
                                    ? [...current, sup]
                                    : current.filter((b) => b !== sup);
                                  setPublicForm({ ...publicForm, brands: next });
                                }}
                                className="accent-emerald-700"
                              />
                              <span className="truncate">{sup}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Nom & Prénom *</label>
                      <input type="text" required value={publicForm.client} onChange={(e) => setPublicForm({ ...publicForm, client: e.target.value })} placeholder="Ex. DUPONT Jean" className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm" />
                    </div>
                    <div>
                      <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Téléphone *</label>
                      <input type="tel" required value={publicForm.phone} onChange={(e) => setPublicForm({ ...publicForm, phone: e.target.value })} placeholder="06..." className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm" />
                    </div>
                    <div>
                      <label className="block text-xs font-bold uppercase text-slate-600 mb-1">E-mail</label>
                      <input type="email" value={publicForm.email} onChange={(e) => setPublicForm({ ...publicForm, email: e.target.value })} placeholder="client@exemple.fr" className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm" />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Latéralité</label>
                      <select
                        value={publicForm.handedness}
                        onChange={(e) => setPublicForm({ ...publicForm, handedness: e.target.value })}
                        className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
                      >
                        <option value="Droitier">Droitier</option>
                        <option value="Gaucher">Gaucher</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Index / Handicap</label>
                      <input
                        type="text"
                        value={publicForm.handicap}
                        onChange={(e) => setPublicForm({ ...publicForm, handicap: e.target.value })}
                        placeholder="Ex. 18.4 ou Débutant"
                        className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Besoins / Notes</label>
                      <input
                        type="text"
                        value={publicForm.notes}
                        onChange={(e) => setPublicForm({ ...publicForm, notes: e.target.value })}
                        placeholder="Objectif, matériel actuel..."
                        className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm"
                      />
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-slate-700">
                      {currentStorePolicy.isPaid
                        ? `Tarif séance : ${currentStorePolicy.priceEur} € TTC${currentStorePolicy.deductible ? ' (déductible en cas d’achat)' : ''}`
                        : 'Séance de fitting offerte'}
                    </span>
                    <button type="submit" className="px-6 py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-bold text-sm cursor-pointer">
                      Confirmer mon rendez-vous
                    </button>
                  </div>
                </form>
              )
            ) : (
              <div className="space-y-4">
                <form onSubmit={handleFindClientBookings} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input type="email" required value={manageEmail} onChange={(e) => setManageEmail(e.target.value)} placeholder="Votre e-mail" className="px-3 py-2 rounded-xl border border-slate-300 text-sm" />
                  <input type="tel" value={managePhone} onChange={(e) => setManagePhone(e.target.value)} placeholder="Téléphone (optionnel)" className="px-3 py-2 rounded-xl border border-slate-300 text-sm" />
                  <button type="submit" disabled={manageLoading} className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold cursor-pointer">Retrouver mes RDV</button>
                </form>
                {manageSearched && (
                  <div className="divide-y divide-slate-100 text-xs">
                    {manageResults.map((b) => (
                      <div key={b.id} className="py-3 flex items-center justify-between">
                        <div><strong>{b.date} à {b.time_slot}</strong> · {b.club_type} ({b.status})</div>
                        {b.status !== 'Annulé' && (
                          <div className="flex gap-2">
                            <button type="button" onClick={() => { setReschedulingBooking(b); setRescheduleDate(b.date); setRescheduleSlot(b.time_slot || ''); }} className="px-3 py-1 rounded border">Déplacer</button>
                            <button type="button" onClick={() => handleCancelClientBooking(b)} className="px-3 py-1 rounded bg-rose-50 text-rose-700">Annuler</button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
                {reschedulingBooking && (
                  <form onSubmit={handleConfirmReschedule} className="p-3 bg-emerald-50 rounded-xl flex gap-2 text-xs">
                    <input type="date" value={rescheduleDate} onChange={(e) => setRescheduleDate(e.target.value)} className="px-2 py-1 rounded border bg-white" />
                    <select value={rescheduleSlot} onChange={(e) => setRescheduleSlot(e.target.value)} className="px-2 py-1 rounded border bg-white">
                      {FITTING_SLOTS.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                    <button type="submit" className="px-3 py-1 rounded bg-emerald-800 text-white font-bold">Valider</button>
                  </form>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (!session || !profile) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-4xl bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-5">
          <div className="lg:col-span-2 bg-gradient-to-br from-emerald-950 via-emerald-900 to-slate-900 p-8 flex flex-col justify-between">
            <div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 text-[11px] font-bold">
                <ShieldCheck className="w-3.5 h-3.5" />
                Réseau US Golf France · Production
              </span>
              <h1 className="text-3xl font-black text-white tracking-tight mt-5">Us Golf DashBoard</h1>
              <p className="text-xs text-emerald-100/80 leading-relaxed mt-3">
                Plateforme centralisée de gestion des commandes, SAV, fittings, dépôts-ventes, prêts matériel et transferts inter-magasins.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsPublicBookingView(true)}
              className="w-full py-2.5 px-3.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold text-white flex items-center justify-between cursor-pointer"
            >
              <span>Page Réservation Fitting</span>
              <Globe className="w-4 h-4 text-emerald-300" />
            </button>
          </div>
          <div className="lg:col-span-3 p-6 sm:p-8 space-y-5">
            {authView === 'login' && (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {QUICK_ACCESS_ACCOUNTS.map((acc) => (
                    <button
                      key={acc.id}
                      type="button"
                      onClick={() => setLoginEmail(acc.email)}
                      className={`px-3 py-2 rounded-xl text-left text-xs font-semibold border cursor-pointer ${
                        loginEmail === acc.email ? 'bg-emerald-900/60 border-emerald-500 text-white' : 'bg-slate-800/70 border-slate-700 text-slate-300'
                      }`}
                    >
                      <div className="truncate">{acc.city}</div>
                      <div className="text-[10px] text-slate-400 truncate">{acc.email}</div>
                    </button>
                  ))}
                </div>
                <form onSubmit={handleLogin} className="space-y-4">
                  <input type="email" required value={loginEmail} onChange={(e) => setLoginEmail(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-white text-sm" />
                  <input type="password" required value={loginPassword} onChange={(e) => setLoginPassword(e.target.value)} placeholder="••••••••" className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-white text-sm" />
                  {loginError && <div className="p-3 rounded-xl bg-rose-950/70 border border-rose-700 text-rose-200 text-xs">{loginError}</div>}
                  <button type="submit" disabled={authLoading} className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm cursor-pointer">
                    {authLoading ? 'Connexion en cours...' : 'Se connecter au poste'}
                  </button>
                  <button type="button" onClick={() => setShowSbConfig((p) => !p)} className="text-xs text-emerald-400 hover:underline cursor-pointer">
                    {showSbConfig ? 'Masquer config Supabase' : 'Configurer Supabase'}
                  </button>
                  {showSbConfig && (
                    <div className="space-y-2 bg-slate-800/60 p-3 rounded-xl">
                      <input type="url" value={sbUrlInput} onChange={(e) => setSbUrlInput(e.target.value)} className="w-full px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-xs text-white" />
                      <input type="text" value={sbAnonKeyInput} onChange={(e) => setSbAnonKeyInput(e.target.value)} className="w-full px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-xs text-white font-mono" />
                    </div>
                  )}
                </form>
              </>
            )}
            {authView === 'forgot' && (
              <form onSubmit={handleRequestPasswordReset} className="space-y-4">
                <input type="email" required value={resetEmail} onChange={(e) => setResetEmail(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-white text-sm" />
                {resetStatusMsg && <div className="p-3 rounded-xl bg-emerald-950 text-emerald-200 text-xs">{resetStatusMsg}</div>}
                <div className="flex gap-2">
                  <button type="button" onClick={() => setAuthView('login')} className="px-4 py-2 rounded-xl bg-slate-800 text-xs">Retour</button>
                  <button type="submit" disabled={authLoading || resetSent} className="flex-1 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold">Envoyer</button>
                </div>
              </form>
            )}
            {authView === 'reset' && (
              <form onSubmit={handleUpdatePassword} className="space-y-4">
                <input type="password" required value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="Nouveau mot de passe" className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-white text-sm" />
                <input type="password" required value={confirmNewPassword} onChange={(e) => setConfirmNewPassword(e.target.value)} placeholder="Confirmer" className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-white text-sm" />
                <button type="submit" className="w-full py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold">Enregistrer</button>
              </form>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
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
          <div className="w-9 h-9 rounded-xl bg-emerald-600 flex items-center justify-center font-black text-sm">US</div>
          <div>
            <div className="text-sm font-extrabold tracking-tight">Us Golf DashBoard</div>
            <div className="text-[11px] text-slate-400">
              {profile.role === 'director'
                ? 'Direction France · Thomas'
                : `${activeStoreObject?.name || 'Point de vente'}${
                    STORE_TEAMS[profile.store_id]?.manager ? ` · Dir. ${STORE_TEAMS[profile.store_id].manager}` : ''
                  }`}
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
                <option key={st.id} value={st.id}>{st.name}</option>
              ))}
            </select>
          )}

          <select
            value={knownCollaborators.includes(operatorName) ? operatorName : ''}
            onChange={(e) => setOperatorName(e.target.value)}
            className="px-3 py-1.5 rounded-xl bg-slate-800 border border-slate-700 text-xs text-white font-semibold"
            title="Collaborateur actif sur le poste"
          >
            <option value="">Conseiller / Vendeur</option>
            {knownCollaborators.map((name) => (
              <option key={name} value={name}>{name}</option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setShowNotifPanel((prev) => !prev)}
            className="relative p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 transition cursor-pointer"
            title="Notifications & Rappels de suivi"
          >
            <BellRing className="w-4 h-4" />
            {orderNotifications.length > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-black flex items-center justify-center">
                {orderNotifications.length}
              </span>
            )}
          </button>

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
          <button type="button" onClick={() => setActiveTab('orders')} className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${activeTab === 'orders' ? 'bg-emerald-900 text-white' : 'text-slate-600 hover:bg-slate-100'}`}>
            <ClipboardList className="w-4 h-4" /><span>Commandes & SAV</span>
          </button>
          <button type="button" onClick={() => setActiveTab('relances')} className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${activeTab === 'relances' ? 'bg-emerald-900 text-white' : 'text-slate-600 hover:bg-slate-100'}`}>
            <BellRing className="w-4 h-4" /><span>Relances ({relancesList.length})</span>
          </button>
          <button type="button" onClick={() => setActiveTab('fittings')} className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${activeTab === 'fittings' ? 'bg-emerald-900 text-white' : 'text-slate-600 hover:bg-slate-100'}`}>
            <Crosshair className="w-4 h-4" /><span>Fittings & Démos</span>
          </button>
          <button type="button" onClick={() => setActiveTab('consignments')} className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${activeTab === 'consignments' ? 'bg-emerald-900 text-white' : 'text-slate-600 hover:bg-slate-100'}`}>
            <Tag className="w-4 h-4" /><span>Dépôt-Vente</span>
          </button>
          <button type="button" onClick={() => setActiveTab('loans')} className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${activeTab === 'loans' ? 'bg-emerald-900 text-white' : 'text-slate-600 hover:bg-slate-100'}`}>
            <Repeat className="w-4 h-4" /><span>Prêts Démo ({activeLoansCount})</span>
          </button>
          <button type="button" onClick={() => setActiveTab('transfers')} className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${activeTab === 'transfers' ? 'bg-emerald-900 text-white' : 'text-slate-600 hover:bg-slate-100'}`}>
            <Truck className="w-4 h-4" /><span>Transferts ({pendingTransfersCount})</span>
          </button>
          <button type="button" onClick={() => setActiveTab('clients')} className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${activeTab === 'clients' ? 'bg-emerald-900 text-white' : 'text-slate-600 hover:bg-slate-100'}`}>
            <Mail className="w-4 h-4" /><span>Clients & HubSpot</span>
          </button>
          {profile.role === 'director' && (
            <button type="button" onClick={() => setActiveTab('direction')} className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${activeTab === 'direction' ? 'bg-emerald-900 text-white' : 'text-slate-600 hover:bg-slate-100'}`}>
              <Building2 className="w-4 h-4" /><span>Pilotage Direction</span>
            </button>
          )}
        </div>
      </nav>

      {showNotifPanel && (
        <div className="fixed right-4 top-16 z-40 w-80 sm:w-96 bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
          <div className="bg-slate-900 text-white px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-bold">
              <BellRing className="w-4 h-4 text-amber-400" />
              <span>Rappels & Alertes ({orderNotifications.length})</span>
            </div>
            <button type="button" onClick={() => setShowNotifPanel(false)} className="text-slate-300 hover:text-white cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="max-h-96 overflow-y-auto divide-y divide-slate-100">
            {orderNotifications.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => {
                  setShowNotifPanel(false);
                  openEditOrder(n.order);
                }}
                className="w-full text-left px-4 py-3 hover:bg-slate-50 transition cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900 truncate">{n.order.client}</span>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap ${
                    n.level === 'danger' ? 'bg-rose-100 text-rose-800' : n.level === 'warning' ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'
                  }`}>
                    {n.badge}
                  </span>
                </div>
                <div className="text-[11px] text-slate-600 mt-1">{n.message}</div>
              </button>
            ))}
            {orderNotifications.length === 0 && (
              <div className="py-8 text-center text-xs text-slate-400">Aucun rappel en attente. Tout est à jour !</div>
            )}
          </div>
        </div>
      )}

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
                    placeholder="Client, produit, marque, tél..."
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs"
                  />
                </div>
                <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold bg-white">
                  <option value="Actifs">Actifs</option>
                  <option value="Tous">Tous statuts</option>
                  {STATUSES.map((st) => <option key={st} value={st}>{st}</option>)}
                </select>
                <select value={kindFilter} onChange={(e) => setKindFilter(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold bg-white">
                  <option value="Tous">Tous types</option>
                  <option value="Commande">Commande</option>
                  <option value="SAV">SAV</option>
                  <option value="Devis client">Devis client</option>
                </select>
                <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold bg-white">
                  <option value="Toutes">Toutes catégories</option>
                  {CATEGORIES.map((cat) => <option key={cat} value={cat}>{cat}</option>)}
                </select>
                <select value={collaboratorFilter} onChange={(e) => setCollaboratorFilter(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold bg-white">
                  <option value="Tous">Tous collaborateurs</option>
                  {knownCollaborators.map((name) => <option key={name} value={name}>{name}</option>)}
                </select>
                <button
                  type="button"
                  onClick={() => setOnlyOrderAlerts((v) => !v)}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold transition cursor-pointer ${
                    onlyOrderAlerts ? 'bg-amber-100 border-amber-400 text-amber-950' : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <BellRing className="w-3.5 h-3.5" />
                  <span>Alertes ({orderNotifications.length})</span>
                </button>
              </div>
              <button type="button" onClick={openCreateOrder} className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold cursor-pointer">
                <Plus className="w-4 h-4" />
                <span>Nouvelle tâche</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 uppercase">
                    <th className="py-2.5 pr-3">Date / Type</th>
                    <th className="py-2.5 px-3">Client / Suivi</th>
                    <th className="py-2.5 px-3">Produit / Fournisseur</th>
                    <th className="py-2.5 px-3">Statut rapide</th>
                    <th className="py-2.5 px-3 text-right">Reste dû</th>
                    <th className="py-2.5 pl-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredOrders.map((ord) => {
                    const dueCents = Math.max(0, (Number(ord.total) || 0) - (Number(ord.deposit) || 0));
                    const alert = orderNotifications.find((n) => n.order.id === ord.id);
                    return (
                      <tr key={ord.id} className="hover:bg-slate-50">
                        <td className="py-3 pr-3 whitespace-nowrap">
                          <div className="font-semibold text-slate-800">{ord.date}</div>
                          <span className={`inline-block mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            ord.kind === 'Devis client' ? 'bg-blue-100 text-blue-800' : ord.kind === 'SAV' ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'
                          }`}>
                            {ord.kind}
                          </span>
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-bold text-slate-900">{ord.client}</div>
                          <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 mt-0.5">
                            {ord.phone && <span className="inline-flex items-center gap-1"><Phone className="w-3 h-3" /><span>{ord.phone}</span></span>}
                            {ord.updated_by && <span className="inline-flex items-center gap-1 text-emerald-800 font-semibold"><UserCheck className="w-3 h-3" /><span>{ord.updated_by}</span></span>}
                          </div>
                          {alert && (
                            <span className={`inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              alert.level === 'danger' ? 'bg-rose-100 text-rose-800' : alert.level === 'warning' ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'
                            }`}>
                              <BellRing className="w-2.5 h-2.5" />
                              <span>{alert.badge}</span>
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-semibold text-slate-800">{ord.product}</div>
                          <div className="text-[11px] text-slate-500">{ord.supplier} · {ord.category}</div>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <select
                            value={ord.status}
                            onChange={(e) => handleQuickOrderStatusChange(ord.id, e.target.value)}
                            className="px-2.5 py-1 rounded-full bg-slate-100 border border-slate-200 text-slate-800 font-bold text-[11px] cursor-pointer"
                          >
                            {STATUSES.map((st) => <option key={st} value={st}>{st}</option>)}
                          </select>
                        </td>
                        <td className="py-3 px-3 text-right font-bold whitespace-nowrap">
                          {ord.kind === 'Devis client' ? formatEur(ord.total) : formatEur(dueCents)}
                        </td>
                        <td className="py-3 pl-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            {ord.email && (
                              <a
                                href={`mailto:${encodeURIComponent(ord.email)}?subject=${encodeURIComponent(`Votre ${ord.kind.toLowerCase()} US Golf — ${ord.product}`)}`}
                                className={`p-1.5 rounded-lg border ${ord.status === 'Reçue' ? 'border-emerald-300 bg-emerald-50 text-emerald-800' : 'border-slate-200 text-slate-600'}`}
                                title="Envoyer un e-mail au client"
                              >
                                <Mail className="w-3.5 h-3.5" />
                              </a>
                            )}
                            <button type="button" onClick={() => handleDuplicateOrder(ord)} className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 cursor-pointer" title="Dupliquer">
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                            <button type="button" onClick={() => setPrintDoc({ type: ord.category === 'Atelier' || ord.kind === 'SAV' ? 'label' : 'order', data: ord })} className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 cursor-pointer" title="Imprimer / PDF">
                              <Printer className="w-3.5 h-3.5" />
                            </button>
                            <button type="button" onClick={() => openEditOrder(ord)} className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold cursor-pointer">
                              Ouvrir
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredOrders.length === 0 && (
                    <tr><td colSpan={6} className="py-8 text-center text-slate-400">Aucune tâche trouvée sur ces critères.</td></tr>
                  )}
                </tbody>
              </table>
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
                      <div className="font-bold text-slate-900 text-sm">{ord.client} · <span className="text-emerald-800">{ord.product}</span></div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        Statut : <strong>{ord.status}</strong> · Tél : {ord.phone || 'Non renseigné'} · Reste à encaisser : <strong className="text-amber-700">{formatEur(dueCents)}</strong>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {ord.status !== 'Client prévenu' && (
                        <button type="button" onClick={() => handleQuickMarkNotified(ord)} className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 cursor-pointer">Marquer prévenu</button>
                      )}
                      <button type="button" onClick={() => handleQuickSettleAndHandover(ord)} className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-700 text-white text-xs font-bold cursor-pointer">
                        <CheckCircle2 className="w-3.5 h-3.5" /><span>Encaisser & Remettre</span>
                      </button>
                    </div>
                  </div>
                );
              })}
              {relancesList.length === 0 && <div className="py-8 text-center text-slate-400 text-xs">Aucune relance prioritaire en attente.</div>}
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
            cells.push({ day: d, iso: `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}` });
          }
          const visibleFittings = scopedFittings.filter((f) => {
            if (fittingKindFilter === 'Fitting' && f.event_kind === 'demonstration') return false;
            if (fittingKindFilter === 'Démo' && f.event_kind !== 'demonstration') return false;
            return true;
          });
          return (
            <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <button type="button" onClick={() => setFittingViewMode('calendar')} className={`flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${fittingViewMode === 'calendar' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700'}`}>
                    <CalendarDays className="w-3.5 h-3.5" /><span>Calendrier</span>
                  </button>
                  <button type="button" onClick={() => setFittingViewMode('list')} className={`flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${fittingViewMode === 'list' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700'}`}>
                    <List className="w-3.5 h-3.5" /><span>Liste</span>
                  </button>
                  <select value={fittingKindFilter} onChange={(e) => setFittingKindFilter(e.target.value)} className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold bg-white">
                    <option value="Tous">Fittings & Démos</option>
                    <option value="Fitting">Fittings uniquement</option>
                    <option value="Démo">Journées Démo uniquement</option>
                  </select>
                </div>
                <div className="flex items-center gap-2">
                  <button type="button" onClick={() => setShowFittingPricingModal(true)} className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 cursor-pointer">Tarifs & Paiement</button>
                  <button type="button" onClick={() => openCreateFitting('')} className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-800 text-white text-xs font-bold cursor-pointer">
                    <Plus className="w-4 h-4" /><span>Nouveau Fitting / Démo</span>
                  </button>
                </div>
              </div>
              {fittingViewMode === 'calendar' ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <button type="button" onClick={() => setCalendarMonth(new Date(year, month - 1, 1))} className="p-2 rounded-xl hover:bg-slate-100 cursor-pointer"><ChevronLeft className="w-4 h-4" /></button>
                    <div className="text-sm font-bold text-slate-900 capitalize">{calendarMonth.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}</div>
                    <button type="button" onClick={() => setCalendarMonth(new Date(year, month + 1, 1))} className="p-2 rounded-xl hover:bg-slate-100 cursor-pointer"><ChevronRight className="w-4 h-4" /></button>
                  </div>
                  <div className="grid grid-cols-7 gap-1.5">
                    {cells.map((cell, idx) => {
                      if (!cell) return <div key={`empty-${idx}`} className="h-24 rounded-xl bg-slate-50/50" />;
                      const dayEvents = visibleFittings.filter((f) => f.date === cell.iso);
                      return (
                        <div key={cell.iso} onClick={() => openCreateFitting(cell.iso)} className="h-24 rounded-xl border border-slate-200 p-1.5 hover:border-emerald-500 cursor-pointer flex flex-col justify-between overflow-hidden bg-white">
                          <div className="text-xs font-bold text-slate-700">{cell.day}</div>
                          <div className="space-y-1 overflow-y-auto">
                            {dayEvents.map((ev) => (
                              <div key={ev.id} onClick={(e) => { e.stopPropagation(); openEditFitting(ev); }} className={`px-1.5 py-0.5 rounded text-[10px] font-bold truncate ${ev.event_kind === 'demonstration' ? 'bg-amber-100 text-amber-900' : 'bg-emerald-100 text-emerald-900'}`}>
                                {ev.time_slot ? `${ev.time_slot} ` : ''}{ev.client}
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
                        <div className="font-bold text-slate-900 text-sm">{fit.date} {fit.time_slot ? `à ${fit.time_slot}` : ''} · {fit.client}</div>
                        <div className="text-xs text-slate-500">{fit.brand} · {fit.club_type} · <strong>{fit.status}</strong></div>
                      </div>
                      <div className="flex items-center gap-2">
                        {fit.event_kind !== 'demonstration' && fit.status !== 'Converti en commande' && (
                          <>
                            <button type="button" onClick={() => handleConvertFittingToOrder(fit, 'Devis client')} className="px-3 py-1.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold cursor-pointer">Devis</button>
                            <button type="button" onClick={() => handleConvertFittingToOrder(fit, 'Commande')} className="px-3 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold cursor-pointer">Commander</button>
                          </>
                        )}
                        <button type="button" onClick={() => openEditFitting(fit)} className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 cursor-pointer">Modifier</button>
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
                <div className="text-xl font-extrabold text-slate-900 mt-0.5">{formatEur(consignmentKpis.inShopCents)}</div>
              </div>
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200">
                <div className="text-[11px] font-bold uppercase text-emerald-700">Commissions Rayon</div>
                <div className="text-xl font-extrabold text-emerald-900 mt-0.5">{formatEur(consignmentKpis.commissionEarnedCents)}</div>
              </div>
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200">
                <div className="text-[11px] font-bold uppercase text-amber-700">À Reverser ({consignmentKpis.nbToPayout})</div>
                <div className="text-xl font-extrabold text-amber-900 mt-0.5">{formatEur(consignmentKpis.pendingPayoutCents)}</div>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <input type="text" value={consignmentSearch} onChange={(e) => setConsignmentSearch(e.target.value)} placeholder="Déposant, matériel, marque..." className="px-3 py-2 rounded-xl border border-slate-300 text-xs" />
                <select value={consignmentStatusFilter} onChange={(e) => setConsignmentStatusFilter(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold bg-white">
                  <option value="Actifs">Actifs</option>
                  <option value="Tous">Tous statuts</option>
                  {CONSIGNMENT_STATUSES.map((st) => <option key={st} value={st}>{st}</option>)}
                </select>
              </div>
              <button type="button" onClick={openCreateConsignment} className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-800 text-white text-xs font-bold cursor-pointer">
                <Plus className="w-4 h-4" /><span>Nouveau dépôt-vente</span>
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 uppercase">
                    <th className="py-2.5 pr-3">Déposant</th>
                    <th className="py-2.5 px-3">Matériel</th>
                    <th className="py-2.5 px-3 text-right">Prix Vente</th>
                    <th className="py-2.5 px-3 text-right">Commission</th>
                    <th className="py-2.5 px-3 text-right">Net Client</th>
                    <th className="py-2.5 px-3">Statut rapide</th>
                    <th className="py-2.5 pl-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredConsignments.map((item) => {
                    const split = computeConsignmentSplit(item.sale_price);
                    const creditSummary = getClientCreditSummary(item.client);
                    return (
                      <tr key={item.id} className="hover:bg-slate-50">
                        <td className="py-3 pr-3">
                          <div className="font-bold text-slate-900">{item.client}</div>
                          <button type="button" onClick={() => { setCreditModalClient(item.client); setCreditDebitEur(''); setCreditDebitNote(''); }} className="mt-1 px-2 py-0.5 rounded-full text-[10px] font-bold border bg-emerald-50 border-emerald-200 text-emerald-800 cursor-pointer">
                            Cagnotte : {formatEur(creditSummary.balanceCents)}
                          </button>
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-semibold text-slate-800">{item.product}</div>
                          <div className="text-[11px] text-slate-500">{item.brand} · {item.condition}</div>
                        </td>
                        <td className="py-3 px-3 text-right font-bold">{formatEur(split.salePriceCents)}</td>
                        <td className="py-3 px-3 text-right text-emerald-800 font-semibold">{formatEur(split.commissionCents)}</td>
                        <td className="py-3 px-3 text-right font-extrabold">{formatEur(split.clientPayoutCents)}</td>
                        <td className="py-3 px-3">
                          <select value={item.status} onChange={(e) => handleQuickConsignmentStatusChange(item.id, e.target.value)} className="px-2.5 py-1 rounded-full bg-slate-100 border text-[11px] font-bold">
                            {CONSIGNMENT_STATUSES.map((st) => <option key={st} value={st}>{st}</option>)}
                          </select>
                        </td>
                        <td className="py-3 pl-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button type="button" onClick={() => setPrintDoc({ type: 'consignment_label', data: item })} className="p-1.5 rounded-lg border border-slate-200 cursor-pointer"><Tag className="w-3.5 h-3.5" /></button>
                            <button type="button" onClick={() => setPrintDoc({ type: 'consignment', data: item })} className="p-1.5 rounded-lg border border-slate-200 cursor-pointer"><Printer className="w-3.5 h-3.5" /></button>
                            {item.status === 'Vendu (à reverser)' && (
                              <button type="button" onClick={() => handleMarkConsignmentPaidOut(item.id)} className="px-2.5 py-1.5 rounded-lg bg-emerald-700 text-white font-semibold cursor-pointer">Reversé</button>
                            )}
                            <button type="button" onClick={() => openEditConsignment(item)} className="px-2.5 py-1.5 rounded-lg bg-slate-900 text-white font-semibold cursor-pointer">Éditer</button>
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
              <div className="flex items-center gap-2">
                <input type="text" value={loanSearch} onChange={(e) => setLoanSearch(e.target.value)} placeholder="Client, club prêté..." className="px-3 py-2 rounded-xl border border-slate-300 text-xs" />
                <select value={loanStatusFilter} onChange={(e) => setLoanStatusFilter(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold bg-white">
                  <option value="Actifs">Actifs</option>
                  <option value="Tous">Tous</option>
                  {LOAN_STATUSES.map((st) => <option key={st} value={st}>{st}</option>)}
                </select>
                {overdueLoansCount > 0 && <span className="px-2.5 py-1 rounded-full bg-rose-100 text-rose-800 text-xs font-bold">{overdueLoansCount} en retard</span>}
              </div>
              <button type="button" onClick={openCreateLoan} className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-800 text-white text-xs font-bold cursor-pointer">
                <Plus className="w-4 h-4" /><span>Nouveau prêt démo</span>
              </button>
            </div>
            <div className="divide-y divide-slate-100">
              {filteredLoans.map((loan) => (
                <div key={loan.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="font-bold text-slate-900 text-sm">
                      {loan.client} · <span className="text-emerald-800">{loan.product}</span>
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
                      <button type="button" onClick={() => handleMarkLoanReturned(loan.id)} className="px-3 py-1.5 rounded-xl bg-emerald-700 text-white text-xs font-bold cursor-pointer">
                        Marquer restitué
                      </button>
                    )}
                    <button type="button" onClick={() => { setIsNewLoan(false); setEditingLoan(loan); }} className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 cursor-pointer">
                      Éditer
                    </button>
                  </div>
                </div>
              ))}
              {filteredLoans.length === 0 && (
                <div className="py-8 text-center text-slate-400 text-xs">Aucun prêt démo trouvé sur ces critères.</div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'transfers' && (
          <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <input type="text" value={transferSearch} onChange={(e) => setTransferSearch(e.target.value)} placeholder="Produit, client, suivi..." className="px-3 py-2 rounded-xl border border-slate-300 text-xs" />
                <select value={transferStatusFilter} onChange={(e) => setTransferStatusFilter(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold bg-white">
                  <option value="Actifs">Actifs</option>
                  <option value="Tous">Tous</option>
                  {TRANSFER_STATUSES.map((st) => <option key={st} value={st}>{st}</option>)}
                </select>
              </div>
              <button type="button" onClick={openCreateTransfer} className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-800 text-white text-xs font-bold cursor-pointer">
                <Plus className="w-4 h-4" /><span>Nouveau transfert</span>
              </button>
            </div>
            <div className="divide-y divide-slate-100">
              {filteredTransfers.map((trf) => {
                const fromName = stores.find((s) => s.id === trf.from_store_id)?.city || trf.from_store_id;
                const toName = stores.find((s) => s.id === trf.to_store_id)?.city || trf.to_store_id;
                return (
                  <div key={trf.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="font-bold text-slate-900 text-sm">
                        {fromName} ➔ {toName} · <span className="text-emerald-800">{trf.product}</span>
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        Statut : <strong>{trf.status}</strong> · Client : {trf.client}
                        {trf.tracking_number ? ` · Suivi : ${trf.tracking_number}` : ''}
                      </div>
                    </div>
                    <button type="button" onClick={() => { setIsNewTransfer(false); setEditingTransfer(trf); }} className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 cursor-pointer">
                      Modifier
                    </button>
                  </div>
                );
              })}
              {filteredTransfers.length === 0 && (
                <div className="py-8 text-center text-slate-400 text-xs">Aucun transfert trouvé sur ces critères.</div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'clients' && (
          <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <input type="text" value={clientSearch} onChange={(e) => setClientSearch(e.target.value)} placeholder="Rechercher un client..." className="px-3 py-2 rounded-xl border border-slate-300 text-xs" />
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                  <input type="checkbox" checked={onlyWithEmail} onChange={(e) => setOnlyWithEmail(e.target.checked)} />
                  <span>Avec e-mail uniquement</span>
                </label>
              </div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={handleCopyClientEmails} className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 cursor-pointer">
                  <Copy className="w-3.5 h-3.5" /><span>Copier e-mails</span>
                </button>
                <button type="button" onClick={handleExportHubspotCsv} className="px-3 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold cursor-pointer">
                  Export CSV HubSpot
                </button>
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center gap-2">
              <Link2 className="w-4 h-4 text-slate-500" />
              <input
                type="url"
                value={hubspotWebhookUrl}
                onChange={(e) => {
                  const val = e.target.value;
                  setHubspotWebhookUrl(val);
                  saveSharedSetting('hubspot_webhook_url', val);
                }}
                placeholder="URL Webhook HubSpot..."
                className="flex-1 min-w-[220px] px-3 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
              />
              <button type="button" onClick={handleSyncHubSpot} disabled={syncingHubspot} className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-800 text-white text-xs font-bold cursor-pointer">
                <Send className="w-3.5 h-3.5" /><span>{syncingHubspot ? 'Envoi...' : 'Synchroniser HubSpot'}</span>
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
                  <div className="text-slate-600 font-semibold">{cl.storeName} · Cumul : {formatEur(cl.totalSpentCents)}</div>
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
                    <th className="py-2.5 px-3">Direction / Équipe</th>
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
                      <td className="py-3 px-3 text-slate-600">
                        <div className="font-semibold text-slate-800">{st.managerName}</div>
                        <div className="text-[10px] text-slate-400">{(STORE_TEAMS[st.id]?.members || []).join(', ')}</div>
                      </td>
                      <td className="py-3 px-3 text-right font-semibold">{st.activeOrders}</td>
                      <td className="py-3 px-3 text-right font-bold">{formatEur(st.totalCents)}</td>
                      <td className="py-3 px-3 text-right text-emerald-700 font-semibold">{formatEur(st.depositCents)}</td>
                      <td className="py-3 px-3 text-right text-amber-700 font-bold">{formatEur(st.receivedUnpaidCents)}</td>
                      <td className="py-3 pl-3 text-right font-semibold">{st.conversionRate}% ({st.convertedFittings}/{st.fittingsCount})</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>

      {editingOrder && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-start sm:items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <form
            onSubmit={handleSaveOrder}
            className="w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-slate-200 max-h-[92vh] flex flex-col overflow-hidden"
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 bg-white shrink-0">
              <h3 className="text-lg font-bold text-slate-900">
                {isNewOrder ? 'Nouvelle tâche' : `Dossier · ${editingOrder.client}`}
              </h3>
              <button type="button" onClick={() => setEditingOrder(null)} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 p-6 overflow-y-auto flex-1">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Type</label>
                  <select value={editingOrder.kind} onChange={(e) => setEditingOrder({ ...editingOrder, kind: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white font-semibold">
                    <option value="Commande">Commande</option>
                    <option value="SAV">SAV</option>
                    <option value="Devis client">Devis client</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Catégorie</label>
                  <select value={editingOrder.category} onChange={(e) => setEditingOrder({ ...editingOrder, category: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white">
                    {CATEGORIES.map((cat) => <option key={cat} value={cat}>{cat}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Statut</label>
                  <select value={editingOrder.status} onChange={(e) => setEditingOrder({ ...editingOrder, status: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white font-semibold">
                    {STATUSES.map((st) => <option key={st} value={st}>{st}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-emerald-800 uppercase mb-1">Collaborateur *</label>
                  <select
                    required
                    value={knownCollaborators.includes(editingOrder.updated_by) ? editingOrder.updated_by : editingOrder.updated_by ? '__CUSTOM__' : ''}
                    onChange={(e) => {
                      if (e.target.value === '__CUSTOM__') {
                        const name = window.prompt('Prénom du collaborateur :', editingOrder.updated_by || '');
                        if (name && name.trim()) setEditingOrder({ ...editingOrder, updated_by: name.trim() });
                      } else {
                        setEditingOrder({ ...editingOrder, updated_by: e.target.value });
                      }
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-emerald-400 bg-emerald-50/40 text-sm font-bold text-slate-900"
                  >
                    <option value="">-- Choisir --</option>
                    {knownCollaborators.map((name) => <option key={name} value={name}>{name}</option>)}
                    <option value="__CUSTOM__">+ Saisir un autre prénom...</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-slate-600 uppercase">Fournisseur</label>
                    <button type="button" onClick={() => setIsAddingSupplier((v) => !v)} className="text-[11px] font-bold text-emerald-700 hover:underline cursor-pointer">+ Nouveau</button>
                  </div>
                  {isAddingSupplier ? (
                    <div className="flex gap-1.5">
                      <input type="text" value={newSupplierInput} onChange={(e) => setNewSupplierInput(e.target.value)} placeholder="Nom..." className="flex-1 px-3 py-2 rounded-xl border text-xs" />
                      <button type="button" onClick={handleAddCustomSupplier} className="px-3 py-2 rounded-xl bg-emerald-800 text-white text-xs font-bold cursor-pointer">OK</button>
                    </div>
                  ) : (
                    <select value={editingOrder.supplier} onChange={(e) => setEditingOrder({ ...editingOrder, supplier: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white">
                      {availableSuppliers.map((sup) => <option key={sup} value={sup}>{sup}</option>)}
                    </select>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Client *</label>
                  <input type="text" required value={editingOrder.client} onChange={(e) => setEditingOrder({ ...editingOrder, client: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input type="tel" value={editingOrder.phone || ''} onChange={(e) => setEditingOrder({ ...editingOrder, phone: e.target.value })} placeholder="Téléphone" className="px-3 py-2 rounded-xl border border-slate-300 text-sm" />
                <input type="email" value={editingOrder.email || ''} onChange={(e) => setEditingOrder({ ...editingOrder, email: e.target.value })} placeholder="E-mail" className="px-3 py-2 rounded-xl border border-slate-300 text-sm" />
              </div>

              <input type="text" required value={editingOrder.product} onChange={(e) => setEditingOrder({ ...editingOrder, product: e.target.value })} placeholder="Désignation produit *" className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input type="text" inputMode="decimal" value={editingOrder.totalEur} onChange={(e) => setEditingOrder({ ...editingOrder, totalEur: e.target.value })} placeholder="Total TTC (€)" className="px-3 py-2 rounded-xl border border-slate-300 text-sm" />
                <input type="text" inputMode="decimal" value={editingOrder.depositEur} onChange={(e) => setEditingOrder({ ...editingOrder, depositEur: e.target.value })} placeholder="Acompte (€)" className="px-3 py-2 rounded-xl border border-slate-300 text-sm" />
                <input type="date" value={editingOrder.due || ''} onChange={(e) => setEditingOrder({ ...editingOrder, due: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300 text-sm" />
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <Wrench className="w-3.5 h-3.5 text-emerald-700" />
                  <span>Specs ({editingOrder.category})</span>
                </div>
                {(CATEGORY_SPEC_CONFIG[editingOrder.category] || CATEGORY_SPEC_CONFIG.Club).map((specField) => {
                  const firstItem = editingOrder.items?.[0] || { name: editingOrder.product || '', qty: 1, status: editingOrder.status, fit: {} };
                  return (
                    <div key={specField.key} className="grid grid-cols-3 gap-2 items-center">
                      <label className="text-xs font-semibold text-slate-600">{specField.label}</label>
                      <input
                        type="text"
                        value={firstItem.fit?.[specField.key] || ''}
                        onChange={(e) => {
                          const nextItems = [...(editingOrder.items || [])];
                          const base = nextItems[0] || { name: editingOrder.product || '', qty: 1, status: editingOrder.status, fit: {} };
                          nextItems[0] = { ...base, fit: { ...(base.fit || {}), [specField.key]: e.target.value } };
                          setEditingOrder({ ...editingOrder, items: nextItems });
                        }}
                        placeholder={specField.placeholder}
                        className="col-span-2 px-3 py-1.5 rounded-lg border text-xs bg-white"
                      />
                    </div>
                  );
                })}
              </div>

              <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-bold text-emerald-950 flex items-center gap-1.5">
                    <BellRing className="w-3.5 h-3.5 text-emerald-700" />
                    <span>Suivi des opérations & Rappels ({editingOrder.kind})</span>
                  </div>
                  {editingOrder.kind === 'Devis client' && (
                    <button
                      type="button"
                      onClick={() => {
                        const in5Days = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
                        setEditingOrder({ ...editingOrder, followupRemindDate: in5Days, followupRemindNote: editingOrder.followupRemindNote || 'Relance devis client (J+5)' });
                      }}
                      className="px-2.5 py-1 rounded-lg bg-emerald-800 text-white text-[10px] font-bold cursor-pointer"
                    >
                      Programmer rappel J+5
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {(ORDER_CHECKLISTS[editingOrder.kind] || ORDER_CHECKLISTS.Commande).map((step) => {
                    const checked = Boolean(editingOrder.followupChecks?.[step.key]);
                    return (
                      <label key={step.key} className="flex items-center gap-2 text-xs bg-white px-2.5 py-1.5 rounded-lg border cursor-pointer">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => setEditingOrder({ ...editingOrder, followupChecks: { ...(editingOrder.followupChecks || {}), [step.key]: e.target.checked } })}
                          className="accent-emerald-700"
                        />
                        <span className={checked ? 'line-through text-slate-400' : 'font-medium'}>{step.label}</span>
                      </label>
                    );
                  })}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input type="date" value={editingOrder.followupRemindDate || ''} onChange={(e) => setEditingOrder({ ...editingOrder, followupRemindDate: e.target.value })} className="px-2.5 py-1.5 rounded-lg border bg-white text-xs" />
                  <input type="text" value={editingOrder.followupRemindNote || ''} onChange={(e) => setEditingOrder({ ...editingOrder, followupRemindNote: e.target.value })} placeholder="Note de rappel..." className="sm:col-span-2 px-2.5 py-1.5 rounded-lg border bg-white text-xs" />
                </div>
              </div>

              <textarea rows={2} value={editingOrder.notes || ''} onChange={(e) => setEditingOrder({ ...editingOrder, notes: e.target.value })} placeholder="Observations..." className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs" />

              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-200">
                <div className="flex gap-2">
                  {!isNewOrder && (
                    <button type="button" onClick={() => openSupplierEmailDraft(editingOrder)} className="px-3.5 py-2 rounded-xl border border-emerald-300 bg-emerald-50 text-xs font-bold text-emerald-900 cursor-pointer">E-mail fournisseur</button>
                  )}
                  {!isNewOrder && (
                    <button type="button" onClick={() => setPrintDoc({ type: editingOrder.category === 'Atelier' || editingOrder.kind === 'SAV' ? 'label' : 'order', data: editingOrder })} className="px-3.5 py-2 rounded-xl border text-xs font-bold text-slate-700 cursor-pointer">Imprimer / PDF</button>
                  )}
                </div>
                <div className="flex gap-2 ml-auto">
                  <button type="button" onClick={() => setEditingOrder(null)} className="px-4 py-2 rounded-xl border text-xs font-semibold cursor-pointer">Annuler</button>
                  <button type="submit" className="px-5 py-2 rounded-xl bg-emerald-800 text-white text-xs font-bold cursor-pointer">Enregistrer</button>
                </div>
              </div>
            </div>
          </form>
        </div>
      )}

      {supplierEmailModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="w-full max-w-xl bg-white rounded-2xl shadow-2xl border p-6 space-y-4">
            <div className="flex justify-between border-b pb-3">
              <h3 className="text-lg font-bold">E-mail Fournisseur · {supplierEmailModal.supplier}</h3>
              <button type="button" onClick={() => setSupplierEmailModal(null)}><X className="w-5 h-5" /></button>
            </div>
            <input type="email" value={supplierEmailModal.to} onChange={(e) => setSupplierEmailModal({ ...supplierEmailModal, to: e.target.value })} placeholder="commandes@fournisseur.fr" className="w-full px-3 py-2 rounded-xl border text-xs" />
            <input type="text" value={supplierEmailModal.subject} onChange={(e) => setSupplierEmailModal({ ...supplierEmailModal, subject: e.target.value })} className="w-full px-3 py-2 rounded-xl border text-xs font-semibold" />
            <textarea rows={8} value={supplierEmailModal.body} onChange={(e) => setSupplierEmailModal({ ...supplierEmailModal, body: e.target.value })} className="w-full px-3 py-2 rounded-xl border text-xs font-mono" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => { navigator.clipboard?.writeText(supplierEmailModal.body); notify('Copié.'); }} className="px-4 py-2 rounded-xl border text-xs font-semibold">Copier</button>
              <a href={`mailto:${encodeURIComponent(supplierEmailModal.to)}?subject=${encodeURIComponent(supplierEmailModal.subject)}&body=${encodeURIComponent(supplierEmailModal.body)}`} className="px-5 py-2 rounded-xl bg-emerald-800 text-white text-xs font-bold">Ouvrir messagerie</a>
            </div>
          </div>
        </div>
      )}

      {editingFitting && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-start sm:items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <form
            noValidate
            onSubmit={handleSaveFitting}
            className="w-full max-w-4xl bg-white rounded-2xl shadow-2xl border border-slate-200 max-h-[92vh] flex flex-col overflow-hidden"
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 bg-white shrink-0">
              <h3 className="text-lg font-bold text-slate-900">
                {isNewFitting
                  ? editingFitting.event_kind === 'demonstration'
                    ? 'Nouvelle Journée Démo'
                    : 'Nouveau Fitting'
                  : `${editingFitting.event_kind === 'demonstration' ? 'Journée Démo' : 'Fitting'} · ${editingFitting.client}`}
              </h3>
              <button
                type="button"
                onClick={() => setEditingFitting(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 p-6 overflow-y-auto flex-1">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Type</label>
                  <select
                    value={editingFitting.event_kind}
                    onChange={(e) => {
                      const nextKind = e.target.value;
                      setEditingFitting({
                        ...editingFitting,
                        event_kind: nextKind,
                        demoSlots:
                          nextKind === 'demonstration' && (!editingFitting.demoSlots || editingFitting.demoSlots.length === 0)
                            ? FITTING_SLOTS.map((time) => ({ time, name: '', phone: '', email: '', note: '' }))
                            : editingFitting.demoSlots
                      });
                    }}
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
                  <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
                    {editingFitting.event_kind === 'demonstration' ? 'Plage horaire' : 'Créneau'}
                  </label>
                  {editingFitting.event_kind === 'demonstration' ? (
                    <input
                      type="text"
                      value={editingFitting.time_slot || '10:00 - 18:00'}
                      onChange={(e) => setEditingFitting({ ...editingFitting, time_slot: e.target.value })}
                      placeholder="Ex. 10:00 - 18:00"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                    />
                  ) : (
                    <select
                      value={editingFitting.time_slot || ''}
                      onChange={(e) => setEditingFitting({ ...editingFitting, time_slot: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white font-semibold"
                    >
                      <option value="">-- Choisir --</option>
                      {FITTING_SLOTS.map((slot) => (
                        <option key={slot} value={slot}>
                          {slot}
                        </option>
                      ))}
                      {editingFitting.time_slot && !FITTING_SLOTS.includes(editingFitting.time_slot) && (
                        <option value={editingFitting.time_slot}>{editingFitting.time_slot}</option>
                      )}
                    </select>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
                    {editingFitting.event_kind === 'demonstration' ? 'Événement / Marque *' : 'Client *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={editingFitting.client}
                    onChange={(e) => setEditingFitting({ ...editingFitting, client: e.target.value })}
                    placeholder={editingFitting.event_kind === 'demonstration' ? 'Ex. Journée Démo Ping' : 'NOM Prénom'}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-emerald-800 uppercase mb-1">
                    Fitter / Collaborateur
                  </label>
                  <select
                    value={knownCollaborators.includes(editingFitting.fitter) ? editingFitting.fitter : ''}
                    onChange={(e) => setEditingFitting({ ...editingFitting, fitter: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-emerald-400 bg-emerald-50/40 text-sm font-bold text-slate-900"
                  >
                    <option value="">-- Choisir --</option>
                    {knownCollaborators.map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Statut</label>
                  <select
                    value={editingFitting.status}
                    onChange={(e) => setEditingFitting({ ...editingFitting, status: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white font-semibold"
                  >
                    {FITTING_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {editingFitting.event_kind === 'fitting' ? (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Téléphone</label>
                      <input
                        type="tel"
                        value={editingFitting.phone || ''}
                        onChange={(e) => setEditingFitting({ ...editingFitting, phone: e.target.value })}
                        placeholder="06..."
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">E-mail</label>
                      <input
                        type="email"
                        value={editingFitting.email || ''}
                        onChange={(e) => setEditingFitting({ ...editingFitting, email: e.target.value })}
                        placeholder="client@exemple.fr"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Type de séance / Compartiment du sac</label>
                      <select
                        value={publicForm.club_type}
                        onChange={(e) => setPublicForm({ ...publicForm, club_type: e.target.value })}
                        className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm bg-white font-semibold"
                      >
                        <optgroup label="Formats de séance TrackMan">
                          {FITTING_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                        </optgroup>
                        <optgroup label="Compartiments du sac">
                          {BAG_COMPARTMENTS.map((comp) => <option key={comp} value={comp}>{comp}</option>)}
                        </optgroup>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                        Marque de clubs souhaitée
                      </label>
                      <select
                        value={publicForm.brands?.[0] || 'Aucune préférence'}
                        onChange={(e) => {
                          const val = e.target.value;
                          setPublicForm({
                            ...publicForm,
                            brands: val === 'Aucune préférence' ? [] : [val]
                          });
                        }}
                        className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm bg-white font-semibold"
                      >
                        <option value="Aucune préférence">Aucune préférence / Multi-marques</option>
                        {[...CLUB_BRANDS].sort((a, b) => a.localeCompare(b, 'fr')).map((brand) => (
                          <option key={brand} value={brand}>
                            {brand}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                        <Wrench className="w-3.5 h-3.5 text-emerald-700" />
                        <span>Tests effectués & Configuration retenue</span>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setEditingFitting({
                            ...editingFitting,
                            tests: [
                              ...(editingFitting.tests || []),
                              { club: '', shaft: '', flex: '', length: '', grip: '', comment: '', retained: false }
                            ]
                          })
                        }
                        className="px-2.5 py-1 rounded-lg bg-emerald-800 text-white text-[10px] font-bold cursor-pointer"
                      >
                        + Ajouter un test
                      </button>
                    </div>

                    {(editingFitting.tests || []).length === 0 && (
                      <div className="text-[11px] text-slate-400">
                        Ajoutez les clubs/shafts testés pendant la séance pour pouvoir basculer vers un Devis ou une Commande.
                      </div>
                    )}

                    {(editingFitting.tests || []).map((test, idx) => (
                      <div key={idx} className="p-2.5 rounded-xl bg-white border border-slate-200 space-y-2 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <label className="inline-flex items-center gap-1.5 font-bold text-emerald-800 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={Boolean(test.retained)}
                              onChange={(e) => {
                                const next = [...(editingFitting.tests || [])];
                                next[idx] = { ...next[idx], retained: e.target.checked };
                                setEditingFitting({ ...editingFitting, tests: next });
                              }}
                              className="accent-emerald-700"
                            />
                            <span>Config retenue</span>
                          </label>
                          <button
                            type="button"
                            onClick={() => {
                              const next = (editingFitting.tests || []).filter((_, i) => i !== idx);
                              setEditingFitting({ ...editingFitting, tests: next });
                            }}
                            className="text-rose-600 font-bold hover:underline cursor-pointer"
                          >
                            Supprimer
                          </button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <input
                            type="text"
                            placeholder="Club testé (ex. G430 Max 10.5°)"
                            value={test.club}
                            onChange={(e) => {
                              const next = [...(editingFitting.tests || [])];
                              next[idx] = { ...next[idx], club: e.target.value };
                              setEditingFitting({ ...editingFitting, tests: next });
                            }}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-300"
                          />
                          <input
                            type="text"
                            placeholder="Shaft"
                            value={test.shaft}
                            onChange={(e) => {
                              const next = [...(editingFitting.tests || [])];
                              next[idx] = { ...next[idx], shaft: e.target.value };
                              setEditingFitting({ ...editingFitting, tests: next });
                            }}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-300"
                          />
                          <input
                            type="text"
                            placeholder="Flex (R/S/X...)"
                            value={test.flex}
                            onChange={(e) => {
                              const next = [...(editingFitting.tests || [])];
                              next[idx] = { ...next[idx], flex: e.target.value };
                              setEditingFitting({ ...editingFitting, tests: next });
                            }}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-300"
                          />
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <input
                            type="text"
                            placeholder="Longueur / Lie"
                            value={test.length}
                            onChange={(e) => {
                              const next = [...(editingFitting.tests || [])];
                              next[idx] = { ...next[idx], length: e.target.value };
                              setEditingFitting({ ...editingFitting, tests: next });
                            }}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-300"
                          />
                          <input
                            type="text"
                            placeholder="Grip"
                            value={test.grip}
                            onChange={(e) => {
                              const next = [...(editingFitting.tests || [])];
                              next[idx] = { ...next[idx], grip: e.target.value };
                              setEditingFitting({ ...editingFitting, tests: next });
                            }}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-300"
                          />
                          <input
                            type="text"
                            placeholder="Avis / résultat"
                            value={test.comment}
                            onChange={(e) => {
                              const next = [...(editingFitting.tests || [])];
                              next[idx] = { ...next[idx], comment: e.target.value };
                              setEditingFitting({ ...editingFitting, tests: next });
                            }}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-300"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2.5">
                  <div className="text-xs font-bold text-amber-950 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-amber-700" />
                    <span>Planning des créneaux — Journée Démo</span>
                  </div>
                  <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                    {(editingFitting.demoSlots && editingFitting.demoSlots.length > 0
                      ? editingFitting.demoSlots
                      : FITTING_SLOTS.map((time) => ({ time, name: '', phone: '', email: '', note: '' }))
                    ).map((slot, idx) => (
                      <div
                        key={slot.time}
                        className="grid grid-cols-12 gap-2 items-center bg-white p-2.5 rounded-xl border border-amber-200 text-xs"
                      >
                        <div className="col-span-1 font-black text-amber-900 text-center">{slot.time}</div>
                        <input
                          type="text"
                          placeholder="Nom & Prénom"
                          value={slot.name}
                          onChange={(e) => {
                            const list =
                              editingFitting.demoSlots && editingFitting.demoSlots.length > 0
                                ? [...editingFitting.demoSlots]
                                : FITTING_SLOTS.map((time) => ({ time, name: '', phone: '', email: '', note: '' }));
                            list[idx] = { ...list[idx], name: e.target.value };
                            setEditingFitting({ ...editingFitting, demoSlots: list });
                          }}
                          className="col-span-3 px-2.5 py-1.5 rounded-lg border border-slate-300"
                        />
                        <input
                          type="tel"
                          placeholder="Tél."
                          value={slot.phone}
                          onChange={(e) => {
                            const list =
                              editingFitting.demoSlots && editingFitting.demoSlots.length > 0
                                ? [...editingFitting.demoSlots]
                                : FITTING_SLOTS.map((time) => ({ time, name: '', phone: '', email: '', note: '' }));
                            list[idx] = { ...list[idx], phone: e.target.value };
                            setEditingFitting({ ...editingFitting, demoSlots: list });
                          }}
                          className="col-span-2 px-2.5 py-1.5 rounded-lg border border-slate-300"
                        />
                        <input
                          type="email"
                          placeholder="E-mail"
                          value={slot.email || ''}
                          onChange={(e) => {
                            const list =
                              editingFitting.demoSlots && editingFitting.demoSlots.length > 0
                                ? [...editingFitting.demoSlots]
                                : FITTING_SLOTS.map((time) => ({ time, name: '', phone: '', email: '', note: '' }));
                            list[idx] = { ...list[idx], email: e.target.value };
                            setEditingFitting({ ...editingFitting, demoSlots: list });
                          }}
                          className="col-span-3 px-2.5 py-1.5 rounded-lg border border-slate-300"
                        />
                        <input
                          type="text"
                          placeholder="Club / note"
                          value={slot.note}
                          onChange={(e) => {
                            const list =
                              editingFitting.demoSlots && editingFitting.demoSlots.length > 0
                                ? [...editingFitting.demoSlots]
                                : FITTING_SLOTS.map((time) => ({ time, name: '', phone: '', email: '', note: '' }));
                            list[idx] = { ...list[idx], note: e.target.value };
                            setEditingFitting({ ...editingFitting, demoSlots: list });
                          }}
                          className="col-span-3 px-2.5 py-1.5 rounded-lg border border-slate-300"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
                  Observations générales
                </label>
                <textarea
                  rows={2}
                  value={editingFitting.notes || ''}
                  onChange={(e) => setEditingFitting({ ...editingFitting, notes: e.target.value })}
                  placeholder="Remarques client, vitesse de swing, index, besoins..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-200">
                <div className="flex gap-2">
                  {!isNewFitting && editingFitting.event_kind !== 'demonstration' && editingFitting.status !== 'Converti en commande' && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleConvertFittingToOrder(editingFitting, 'Devis client')}
                        className="px-3.5 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold cursor-pointer"
                      >
                        Convertir en Devis
                      </button>
                      <button
                        type="button"
                        onClick={() => handleConvertFittingToOrder(editingFitting, 'Commande')}
                        className="px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold cursor-pointer"
                      >
                        Convertir en Commande
                      </button>
                    </>
                  )}
                </div>
                <div className="flex items-center gap-2 ml-auto">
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
              </div>
            </div>
          </form>
        </div>
      )}

      {editingConsignment && (() => {
        const split = computeConsignmentSplit(toCents(editingConsignment.salePriceEur));
        return (
          <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4 overflow-y-auto">
            <form
              onSubmit={handleSaveConsignment}
              className="w-full max-w-xl bg-white rounded-2xl shadow-2xl border border-slate-200 p-6 space-y-4 my-8"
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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Téléphone</label>
                  <input
                    type="tel"
                    value={editingConsignment.phone || ''}
                    onChange={(e) => setEditingConsignment({ ...editingConsignment, phone: e.target.value })}
                    placeholder="06..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">E-mail</label>
                  <input
                    type="email"
                    value={editingConsignment.email || ''}
                    onChange={(e) => setEditingConsignment({ ...editingConsignment, email: e.target.value })}
                    placeholder="client@exemple.fr"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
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

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">État du produit</label>
                  <select
                    value={editingConsignment.condition || 'Très bon état'}
                    onChange={(e) => setEditingConsignment({ ...editingConsignment, condition: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    <option value="Comme neuf">Comme neuf</option>
                    <option value="Excellent état">Excellent état</option>
                    <option value="Très bon état">Très bon état</option>
                    <option value="Bon état">Bon état</option>
                    <option value="État d'usage">État d'usage</option>
                  </select>
                </div>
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

              <div>
                <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
                  Observations / Détails techniques
                </label>
                <textarea
                  rows={2}
                  value={editingConsignment.notes || ''}
                  onChange={(e) => setEditingConsignment({ ...editingConsignment, notes: e.target.value })}
                  placeholder="Shaft, flex, grip, housse incluse, rayures..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                />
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

      {creditModalClient && (() => {
        const summary = getClientCreditSummary(creditModalClient);
        return (
          <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4 overflow-y-auto">
            <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-200 p-6 space-y-4 my-8">
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <div>
                  <h3 className="text-lg font-bold text-slate-900">Cagnotte Dépôt-Vente · {summary.normName}</h3>
                  <p className="text-xs text-slate-500">Crédit magasin partagé multi-postes (Supabase)</p>
                </div>
                <button
                  type="button"
                  onClick={() => setCreditModalClient(null)}
                  className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center text-xs">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[10px] font-bold uppercase text-slate-400">Cumul Ventes</div>
                  <div className="text-sm font-extrabold text-slate-900 mt-0.5">{formatEur(summary.earnedCents)}</div>
                </div>
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200">
                  <div className="text-[10px] font-bold uppercase text-amber-700">Déjà Utilisé</div>
                  <div className="text-sm font-extrabold text-amber-900 mt-0.5">{formatEur(summary.usedCents)}</div>
                </div>
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                  <div className="text-[10px] font-bold uppercase text-emerald-700">Solde Dispo</div>
                  <div className="text-sm font-extrabold text-emerald-900 mt-0.5">{formatEur(summary.balanceCents)}</div>
                </div>
              </div>

              <form onSubmit={handleAddCreditDebit} className="space-y-3 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="block font-semibold text-slate-600 uppercase mb-1">Montant à déduire (€)</label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={creditDebitEur}
                      onChange={(e) => setCreditDebitEur(e.target.value)}
                      placeholder="Ex. 50.00"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-600 uppercase mb-1">Motif / Ticket</label>
                    <input
                      type="text"
                      value={creditDebitNote}
                      onChange={(e) => setCreditDebitNote(e.target.value)}
                      placeholder="Ex. Achat balles / Regripping"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-bold cursor-pointer"
                >
                  Déduire de la cagnotte
                </button>
              </form>

              {summary.usages.length > 0 && (
                <div className="space-y-1.5 max-h-40 overflow-y-auto border-t border-slate-100 pt-3 text-xs">
                  <div className="font-bold text-slate-500 uppercase text-[10px]">Historique des débits</div>
                  {summary.usages.map((u) => (
                    <div key={u.id} className="flex items-center justify-between py-1 border-b border-slate-50">
                      <div>
                        <span className="font-semibold text-slate-800">{u.note}</span>
                        <span className="text-slate-400 ml-2">({u.date} · {u.by})</span>
                      </div>
                      <span className="font-bold text-rose-700">- {formatEur(u.amountCents)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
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

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Magasin expéditeur</label>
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

      {showFittingPricingModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-slate-200 p-6 space-y-4 my-8">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-lg font-bold text-slate-900">Tarifs & Paiement Fitting par magasin</h3>
              <button
                type="button"
                onClick={() => setShowFittingPricingModal(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-2.5 max-h-96 overflow-y-auto text-xs">
              {(stores.length > 0 ? stores : NETWORK_STORES).map((st) => {
                const pol = storeFittingPolicies[st.id] || { isPaid: false, priceEur: 0, deductible: true, paymentUrl: '' };
                return (
                  <div key={st.id} className="p-3 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
                    <div className="font-bold text-slate-900">{st.name}</div>
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="inline-flex items-center gap-1.5 font-semibold">
                        <input
                          type="checkbox"
                          checked={pol.isPaid}
                          onChange={(e) => {
                            const next = { ...storeFittingPolicies, [st.id]: { ...pol, isPaid: e.target.checked } };
                            setStoreFittingPolicies(next);
                            saveSharedSetting('store_fitting_policies', next);
                          }}
                        />
                        <span>Payant</span>
                      </label>
                      <input
                        type="number"
                        value={pol.priceEur}
                        onChange={(e) => {
                          const next = { ...storeFittingPolicies, [st.id]: { ...pol, priceEur: Number(e.target.value) || 0 } };
                          setStoreFittingPolicies(next);
                          saveSharedSetting('store_fitting_policies', next);
                        }}
                        className="w-20 px-2 py-1 rounded-lg border border-slate-300"
                      />
                      <span>€</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {printDoc && (() => {
        const docStore = stores.find((s) => s.id === printDoc.data.store_id) || activeStoreObject || NETWORK_STORES[0];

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
                      {printDoc.type === 'consignment_label'
                        ? 'Étiquette Prix Vitrine'
                        : printDoc.type === 'consignment'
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

                {printDoc.type === 'consignment_label' ? (() => {
                  const rawSaleCents = printDoc.data.salePriceEur
                    ? toCents(printDoc.data.salePriceEur)
                    : Number(printDoc.data.sale_price) || 0;
                  return (
                    <div className="max-w-sm mx-auto border-2 border-dashed border-slate-400 rounded-2xl p-6 text-center space-y-3">
                      <div className="text-[11px] font-bold uppercase tracking-widest text-emerald-800">
                        Occasion · Dépôt-Vente
                      </div>
                      <div className="text-lg font-black text-slate-900">{printDoc.data.brand}</div>
                      <div className="text-sm font-bold text-slate-800">{printDoc.data.product}</div>
                      <div className="text-xs text-slate-600">
                        État : <strong>{printDoc.data.condition || 'Très bon état'}</strong>
                      </div>
                      {printDoc.data.notes && (
                        <div className="text-[11px] text-slate-500 italic">{printDoc.data.notes}</div>
                      )}
                      <div className="text-3xl font-black text-emerald-900 pt-2 border-t border-slate-200">
                        {formatEur(rawSaleCents)}
                      </div>
                      <div className="text-[10px] text-slate-400 font-mono">
                        Déposé le {printDoc.data.date} · {docStore?.city || 'US Golf'}
                      </div>
                    </div>
                  );
                })() : printDoc.type === 'consignment' ? (() => {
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
                                      • {it.ean ? `[EAN/Réf: ${it.ean}] ` : ''}{it.name} {specs ? `(${specs})` : ''}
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
