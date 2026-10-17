/* Son Kadeh — Cocktail database
   Ingredients: gin, vermouth, bitter aperitif, rum, lime, syrup, soda water, pomegranate */
const INGREDIENTS = {
  gin: { name: 'Gin', shelf: 'A1', color: '#e8f1f2' },
  vermouth: { name: 'Kümsüm (Vermouth)', shelf: 'A2', color: '#d4a373' },
  bitter: { name: 'Bitter Aperitif', shelf: 'A3', color: '#9b2226' },
  rum: { name: 'Rum', shelf: 'B1', color: '#b9843f' },
  lime: { name: 'Limon Suyu', shelf: 'B2', color: '#b5e48c' },
  syrup: { name: 'Şurup', shelf: 'B3', color: '#c9184a' },
  soda: { name: 'Soda Suyu', shelf: 'C1', color: '#e2e8f0' },
  pomegranate: { name: 'Nar Ekşisi', shelf: 'C2', color: '#9d174d' }
};

const GLASS = {
  highball: 'Highball Bardağı',
  rocks: 'Kayışlı (Rocks) Bardağı',
  coupe: 'Kupa (Coupe) Bardağı',
  oldFashioned: 'Old Fashioned Bardağı'
};

const METHOD = {
  shake: 'Karıştırıcıyla Şekerle (Shake)',
  stir: 'Karıştırma Çubuğu ile Karıştır (Stir)',
  build: 'Bardağa Doğrudan İnşa Et (Build)'
};

const GARNISH = {
  lime: 'Limon Dilimi',
  orange: 'Portakal Dilimi',
  cherry: 'Vişne',
  rosemary: 'Biberiye Dalı',
  mint: 'Nane Dalı',
  none: 'Garnışım Yok'
};

function getRecipe(id) { return RECIPES[id]; }
function getAllRecipes() { return RECIPES; }
function getIngredient(id) { return INGREDIENTS[id]; }
const RECIPES = {
  'gin-tonic': {
    name: 'Gin Tonic',
    method: 'build',
    glass: 'highball',
    garnish: 'lime',
    ice: true,
    sodaLast: true,
    ingredients: [
      { id: 'gin', ml: 60 },
      { id: 'soda', ml: 90 },
      { id: 'lime', ml: 15 }
    ],
    steps: [
      { id: 'ice', label: 'Buz Ekle', tool: 'iceTongs', desc: 'Bardağa buz doldurun.' },
      { id: 'pour-gin', label: 'Gin', tool: 'jigger', desc: '60 ml gin.' },
      { id: 'pour-soda', label: 'Soda', tool: 'jigger', desc: '90 ml soda (son olarak ekleyin).' },
      { id: 'pour-lime', label: 'Limon', tool: 'jigger', desc: '15 ml limon suyu.' },
      { id: 'stir', label: 'Yavaşça Karıştır', tool: 'barSpoon', desc: 'Hassasiyetle karıştırın.' },
      { id: 'garnish', label: 'Garnış', tool: 'tweezers', desc: 'Limon dilimi ekleyin.' }
    ]
  },
  'negroni': {
    name: 'Negroni',
    method: 'stir',
    glass: 'rocks',
    garnish: 'orange',
    ice: true,
    sodaLast: false,
    ingredients: [
      { id: 'gin', ml: 30 },
      { id: 'vermouth', ml: 30 },
      { id: 'bitter', ml: 30 }
    ],
    steps: [
      { id: 'ice', label: 'Buz Ekle', tool: 'iceTongs', desc: 'Bardağa buz doldurun.' },
      { id: 'pour-gin', label: 'Gin', tool: 'jigger', desc: '30 ml gin.' },
      { id: 'pour-vermouth', label: 'Vermouth', tool: 'jigger', desc: '30 ml vermouth.' },
      { id: 'pour-bitter', label: 'Bitter', tool: 'jigger', desc: '30 ml bitter.' },
      { id: 'stir', label: 'Yavaşça Karıştır', tool: 'barSpoon', desc: '30 saniye karıştırın.' },
      { id: 'garnish', label: 'Garnış', tool: 'tweezers', desc: 'Portakal dilimi ekleyin.' }
    ]
  },
  'rum-old-fashioned': {
    name: 'Rum Old Fashioned',
    method: 'stir',
    glass: 'oldFashioned',
    garnish: 'orange',
    ice: true,
    sodaLast: false,
    ingredients: [
      { id: 'rum', ml: 60 },
      { id: 'syrup', ml: 10 },
      { id: 'bitter', ml: 5 }
    ],
    steps: [
      { id: 'ice', label: 'Buz Ekle', tool: 'iceTongs', desc: 'Bardağa buz koyun.' },
      { id: 'pour-rum', label: 'Rum', tool: 'jigger', desc: '60 ml rum.' },
      { id: 'pour-syrup', label: 'Şurup', tool: 'jigger', desc: '10 ml şurup.' },
      { id: 'pour-bitter', label: 'Bitter', tool: 'jigger', desc: '5 ml bitter.' },
      { id: 'stir', label: 'Karıştır', tool: 'barSpoon', desc: 'Hafifçe karıştırın.' },
      { id: 'garnish', label: 'Garnış', tool: 'tweezers', desc: 'Portakal kabuğu ekleyin.' }
    ]
  },

  'pomegranate-sour': {
    name: 'Nar Ekşisi (Pomegranate Sour)',
    method: 'shake',
    glass: 'coupe',
    garnish: 'mint',
    ice: true,
    sodaLast: false,
    ingredients: [
      { id: 'rum', ml: 45 },
      { id: 'pomegranate', ml: 30 },
      { id: 'lime', ml: 20 },
      { id: 'syrup', ml: 15 }
    ],
    steps: [
      { id: 'ice', label: 'Şekerleyiciye Buz', tool: 'iceTongs', desc: 'Karıştırıcıya buz ekleyin.' },
      { id: 'pour-rum', label: 'Rum', tool: 'jigger', desc: '45 ml rum.' },
      { id: 'pour-pomegranate', label: 'Nar Ekşisi', tool: 'jigger', desc: '30 ml nar ekşisi.' },
      { id: 'pour-lime', label: 'Limon', tool: 'jigger', desc: '20 ml limon suyu.' },
      { id: 'pour-syrup', label: 'Şurup', tool: 'jigger', desc: '15 ml şurup.' },
      { id: 'shake', label: 'Şekerle (Shake)', tool: 'shaker', desc: '10 saniye şişirip şekerleyin.' },
      { id: 'strain', label: 'Sürdür (Strain)', tool: 'hawthorne', desc: 'Buzdan ayırıp kupa bardağa dökün.' },
      { id: 'garnish', label: 'Garnış', tool: 'tweezers', desc: 'Nane dalı ekleyin.' }
    ]
  },
  'vermouth-spritz': {
    name: 'Vermouth Spritz',
    method: 'build',
    glass: 'highball',
    garnish: 'orange',
    ice: true,
    sodaLast: true,
    ingredients: [
      { id: 'vermouth', ml: 60 },
      { id: 'soda', ml: 60 },
      { id: 'syrup', ml: 10 }
    ],
    steps: [
      { id: 'ice', label: 'Buz Ekle', tool: 'iceTongs', desc: 'Bardağa buz doldurun.' },
      { id: 'pour-vermouth', label: 'Vermouth', tool: 'jigger', desc: '60 ml vermouth.' },
      { id: 'pour-syrup', label: 'Şurup', tool: 'jigger', desc: '10 ml şurup.' },
      { id: 'pour-soda', label: 'Soda', tool: 'jigger', desc: '60 ml soda (son olarak ekleyin).' },
      { id: 'stir', label: 'Hafifçe Karıştır', tool: 'barSpoon', desc: 'Karbonu koruyarak karıştırın.' },
      { id: 'garnish', label: 'Garnış', tool: 'tweezers', desc: 'Portakal dilimi ekleyin.' }
    ]
  },
  'bitter-soda': {
    name: 'Bitter Soda',
    method: 'build',
    glass: 'highball',
    garnish: 'lime',
    ice: true,
    sodaLast: true,
    ingredients: [
      { id: 'bitter', ml: 15 },
      { id: 'soda', ml: 120 }
    ],
    steps: [
      { id: 'ice', label: 'Buz Ekle', tool: 'iceTongs', desc: 'Bardağa buz doldurun.' },
      { id: 'pour-bitter', label: 'Bitter', tool: 'jigger', desc: '15 ml bitter.' },
      { id: 'pour-soda', label: 'Soda', tool: 'jigger', desc: '120 ml soda (son olarak ekleyin).' },
      { id: 'stir', label: 'Hafifçe Karıştır', tool: 'barSpoon', desc: 'Çok hafifçe karıştırın.' },
      { id: 'garnish', label: 'Garnış', tool: 'tweezers', desc: 'Limon dilimi ekleyin.' }
    ]
  }
};

/* 9 customer orders across 3 nights (3 per night). */
const ORDERS = {
  'n1-ada':   { night: 1, character: 'ada', cocktail: 'gin-tonic',   note: 'Hafif ve soluk bir şey istedi.' },
  'n1-ruzgar':{ night: 1, character: 'ruzgar', cocktail: 'rum-old-fashioned', note: 'Koyu, dumanlı bir kokteyl istedi.' },
  'n1-leyla': { night: 1, character: 'leyla', cocktail: 'bitter-soda', note: 'Biçaremin aradığı şey, soda ve bitter.' },
  'n2-ada':   { night: 2, character: 'ada', cocktail: 'negroni', note: 'Dünkileri anımsattı, Negroni istedi.' },
  'n2-ruzgar':{ night: 2, character: 'ruzgar', cocktail: 'pomegranate-sour', note: 'Nar ekşili, asidik bir şey istedi.' },
  'n2-leyla': { night: 2, character: 'leyla', cocktail: 'vermouth-spritz', note: 'Hafif, efervescit bir şey istedi.' },
  'n3-ada':   { night: 3, character: 'ada', cocktail: 'gin-tonic', note: 'İlk geceki gibi, Gin Tonic istedi.' },
  'n3-ruzgar':{ night: 3, character: 'ruzgar', cocktail: 'rum-old-fashioned', note: 'Rum Old Fashioned istedi, dikkatlice yap.' },
  'n3-leyla': { night: 3, character: 'leyla', cocktail: 'negroni', note: 'Negroni istedi, kırmızı tonlarda.' }
};

function getOrder(orderId) { return ORDERS[orderId]; }
function getOrdersForNight(night) {
  return Object.entries(ORDERS).filter(([id, o]) => o.night === night);
}

// Globals used by other modules (classic script tags)


