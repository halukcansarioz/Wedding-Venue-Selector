const STORAGE_KEY = 'dugun_mekani_secici_v2';

const CRITERIA = [
  { key: 'atmosphere', label: 'Atmosfer & Estetik' },
  { key: 'catering', label: 'Catering & Menü' },
  { key: 'location', label: 'Konum & Ulaşım' },
  { key: 'rainPlan', label: 'Yağmur / B Planı' },
  { key: 'soundFlex', label: 'Ses & Saat Esnekliği' },
  { key: 'service', label: 'Hizmet & Organizasyon' },
];

const STATUS_BADGES = {
  'Görüşülecek': 'bg-stone-100 text-stone-700 border-stone-200',
  'Gezildi': 'bg-sky-50 text-sky-700 border-sky-200',
  'Teklif Alındı': 'bg-indigo-50 text-indigo-700 border-indigo-200',
  'Opsiyonlu': 'bg-amber-50 text-amber-800 border-amber-200',
  'Elendi': 'bg-red-50 text-red-700 border-red-200',
};

const TYPE_IMAGES = {
  'Kır Düğünü': 'assets/kir-dugunu.jpg',
  'Deniz Kenarı': 'assets/deniz-kenari.jpg',
  'Balo Salonu': 'assets/balo-salonu.jpg',
  'Butik / Restoran': 'assets/deniz-kenari.jpg',
};

const DEFAULT_CHECKLIST = [
  { id: 'c1', cat: 'Sözleşme & Fiyat', text: 'Belirtilen fiyatlara %20 KDV ve servis ücreti dahil mi?', done: false },
  { id: 'c2', cat: 'Sözleşme & Fiyat', text: 'Kapora oranı nedir ve tarih değişikliği/iptal koşulları nasıl?', done: false },
  { id: 'c3', cat: 'Teknik & B Planı', text: 'Yağmur veya rüzgar durumunda kapalı alan kapasitesi tüm davetlileri karşılıyor mu?', done: false },
  { id: 'c4', cat: 'Teknik & B Planı', text: 'Elektrik kesintisi için tam kapasite jeneratör mevcut mu?', done: false },
  { id: 'c5', cat: 'Yeme & İçme', text: 'Düğün öncesi menü tadımı fiyata dahil mi, kaç kişi katılabiliyor?', done: false },
  { id: 'c6', cat: 'Misafir Deneyimi', text: 'Müzik ve ses yayını en geç saat kaça kadar izinli?', done: false },
  { id: 'c7', cat: 'Misafir Deneyimi', text: 'Otopark kapasitesi ve vale hizmeti nasıl sağlanıyor?', done: false },
  { id: 'c8', cat: 'Sözleşme & Fiyat', text: 'Dışarıdan fotoğrafçı veya organizasyon firması getirmek serbest mi, ek bedel var mı?', done: false },
];

const DEFAULT_STATE = {
  guests: 200,
  budget: 450000,
  weddingDate: '',
  budgetVenueId: null,
  midPayPct: 30,
  giftPerGuest: 0,
  activeTab: 'venues',
  filterType: 'all',
  filterStatus: 'all',
  filterSearch: '',
  filterBudgetOnly: false,
  filterShortlistOnly: false,
  sortBy: 'score',
  weights: { budget: 5, atmosphere: 4, catering: 4, location: 3, rainPlan: 4, soundFlex: 3, service: 4 },
  compareIds: ['v1', 'v2', 'v3'],
  winnerId: null,
  venues: [
    {
      id: 'v1', name: 'Zeytinlik Kır Bahçesi (Örnek)', location: 'Sapanca / Kırkpınar', type: 'Kır Düğünü',
      status: 'Teklif Alındı', capMin: 100, capMax: 400, perPerson: 1550, fixedFee: 55000, extras: 45000,
      vatIncluded: true, serviceRate: 0, depositPct: 30, rainPlan: 'Çadır / Tente Opsiyonu', curfew: '00:00',
      contact: 'Selin Hanım', visitDate: '', shortlisted: true,
      notes: 'Doğal ağaç dokusu harika; çadır kurulumu için ekstra süre isteniyor.',
      scores: { atmosphere: 9, catering: 8, location: 8, rainPlan: 6, soundFlex: 7, service: 8 },
    },
    {
      id: 'v2', name: 'Mavi Kıyı Teras (Örnek)', location: 'Körfez / Sahil', type: 'Deniz Kenarı',
      status: 'Opsiyonlu', capMin: 80, capMax: 280, perPerson: 1650, fixedFee: 55000, extras: 35000,
      vatIncluded: false, serviceRate: 10, depositPct: 35, rainPlan: 'Kapalı Salon Mevcut', curfew: '01:00',
      contact: 'Murat Bey', visitDate: '', shortlisted: true,
      notes: 'Gün batımı manzarası güçlü; ancak teklife KDV ve %10 servis sonradan ekleniyor.',
      scores: { atmosphere: 10, catering: 9, location: 7, rainPlan: 9, soundFlex: 8, service: 9 },
    },
    {
      id: 'v3', name: 'Grand Konak Balo Salonu (Örnek)', location: 'İzmit Merkez', type: 'Balo Salonu',
      status: 'Gezildi', capMin: 120, capMax: 550, perPerson: 1400, fixedFee: 45000, extras: 30000,
      vatIncluded: true, serviceRate: 0, depositPct: 25, rainPlan: 'Kapalı Salon Mevcut', curfew: '02:00',
      contact: 'Zeynep Hanım', visitDate: '', shortlisted: false,
      notes: 'Hava koşulundan tamamen bağımsız, ulaşımı kolay ve geç saate kadar müzik izinli.',
      scores: { atmosphere: 8, catering: 8, location: 10, rainPlan: 10, soundFlex: 10, service: 8 },
    },
    {
      id: 'v4', name: 'Avlu Butik Bahçe & Restoran (Örnek)', location: 'Başiskele / Yuvacık', type: 'Butik / Restoran',
      status: 'Görüşülecek', capMin: 40, capMax: 160, perPerson: 1750, fixedFee: 20000, extras: 20000,
      vatIncluded: true, serviceRate: 0, depositPct: 20, rainPlan: 'Kapalı Salon Mevcut', curfew: '00:30',
      contact: '', visitDate: '', shortlisted: false,
      notes: 'Samimi ve şef menüsü odaklı butik davetler için ideal.',
      scores: { atmosphere: 9, catering: 10, location: 7, rainPlan: 9, soundFlex: 7, service: 9 },
    },
  ],
  checklist: DEFAULT_CHECKLIST,
};
