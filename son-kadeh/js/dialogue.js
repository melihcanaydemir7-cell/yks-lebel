/* Son Kadeh — Dialogue data (visual novel scenes) */
/* Scene shape:
   { id, night, character, speaker, text, bg, sfx,
     choices: [{ text, next, flag, choiceKey, requireFlag, requireServed }],
     autoNext, onEnter (fn name), onExit (fn name) }
*/

const DIALOGUE = {};

DIALOGUE['start'] = {
  id: 'start', night: 1, speaker: 'Sahne Açıklaması',
  text: 'Yağmur, liman kasabasının küçük bir barsını sıcacık bir amber ışıkla sarıyor. Geri dönüş kapısı açılıyor. İlk misafiriniz kapıda.',
  sfx: 'door',
  choices: [
    { text: 'Kapıyı aç ve Ada\'ı içeri al.', next: 'n1-ada-intro', flag: 'ada_unlocked', choiceKey: 'n1-door-ada' },
    { text: 'Bir dakika bekle, barı hazırla.', next: 'n1-ada-intro', choiceKey: 'n1-door-wait' }
  ]
};

DIALOGUE['n1-ada-intro'] = {
  id: 'n1-ada-intro', night: 1, character: 'ada', speaker: 'Ada',
  text: 'Merhaba. Bu yağmur içinde bir yerlere sığınmak gerekti. Burası sessiz mi?',
  choices: [
    { text: 'Tabii ki, hoş geldin. İstediğin bir şeyler mi var?', next: 'n1-ada-order', choiceKey: 'n1-ada-q1-welcome' },
    { text: 'Yoğun bir gece olacak gibi görünmüyor.', next: 'n1-ada-order', choiceKey: 'n1-ada-q1-quiet' }
  ]
};

DIALOGUE['n1-ada-order'] = {
  id: 'n1-ada-order', night: 1, character: 'ada', speaker: 'Ada',
  text: 'Bir Gin Tonic isterim. Hafif, soluk, biraz narin.',
  onEnter: 'serveDrink:n1-ada',
  autoNext: 'n1-ada-after'
};

DIALOGUE['n1-ada-after'] = {
  id: 'n1-ada-after', night: 1, character: 'ada', speaker: 'Ada',
  text: 'Teşekkürler. Bu içecek, dün geceki geceyi anımsattı bana. Bazen eski şeyleri yeniden denemek iyidir.',
  choices: [
    { text: 'Eski şeyler mi? Anlatmak ister misin?', next: 'n1-ada-deep', flag: 'ada_opened', choiceKey: 'n1-ada-q2-deep' },
    { text: 'Keyfinize gelsin, istediğiniz kadar durabilirsiniz.', next: 'n1-ruzgar-intro', choiceKey: 'n1-ada-q2-short' }
  ]
};

DIALOGUE['n1-ada-deep'] = {
  id: 'n1-ada-deep', night: 1, character: 'ada', speaker: 'Ada',
  text: 'Bir süre önce buraya geliyordum. Sonra hayat ilerledi, ben de kaça corriente geçtim. Bugün tekrar geldim, belki bir şeyleri düzeltmek için.',
  autoNext: 'n1-ruzgar-intro'
};
DIALOGUE['n1-ruzgar-intro'] = {
  id: 'n1-ruzgar-intro', night: 1, character: 'ruzgar', speaker: 'Rüzgâr',
  text: 'Sakin bir akşam. Bu barın kara köşesinde bir yer oturmak isterim.',
  sfx: 'door',
  choices: [
    { text: 'Tabii, size yer ayırtayım. Ne içmek istersiniz?', next: 'n1-ruzgar-order', choiceKey: 'n1-ruzgar-q1-welcome' },
    { text: 'Müsait olan yerlerden herhangi birini seçebilirsiniz.', next: 'n1-ruzgar-order', choiceKey: 'n1-ruzgar-q1-casual' }
  ]
};

DIALOGUE['n1-ruzgar-order'] = {
  id: 'n1-ruzgar-order', night: 1, character: 'ruzgar', speaker: 'Rüzgâr',
  text: 'Rum Old Fashioned. Koyu, dumanlı, ağır.',
  onEnter: 'serveDrink:n1-ruzgar',
  autoNext: 'n1-ruzgar-after'
};

DIALOGUE['n1-ruzgar-after'] = {
  id: 'n1-ruzgar-after', night: 1, character: 'ruzgar', speaker: 'Rüzgâr',
  text: 'Bu içecek... hatırlatıyor. Yağmur, deniz, bir liman. Her şeyin bir sonu olduğuna inanıyorum, ama sonların yeni başlangıçlar da olabileceğini.',
  choices: [
    { text: 'Sonların yeni başlangıçlar olabileceğine siz de mi inanıyorsunuz?', next: 'n1-ruzgar-deep', flag: 'ruzgar_opened', choiceKey: 'n1-ruzgar-q2-deep' },
    { text: 'Gece henüz genç, bolca vakit var.', next: 'n1-leyla-intro', choiceKey: 'n1-ruzgar-q2-short' }
  ]
};

DIALOGUE['n1-ruzgar-deep'] = {
  id: 'n1-ruzgar-deep', night: 1, character: 'ruzgar', speaker: 'Rüzgâr',
  text: 'İnanıyorum. Bazen bir kapının kapanması, başka birinin açılması için gerekir. Bu kapı benim için geçti mi, öğreneceğim.',
  autoNext: 'n1-leyla-intro'
};

DIALOGUE['n1-leyla-intro'] = {
  id: 'n1-leyla-intro', night: 1, character: 'leyla', speaker: 'Leyla',
  text: 'Merhaba. Sıcak bir yer bulmak istedim. Bu bar çok garip bir enerji taşıyor gibi.',
  sfx: 'door',
  choices: [
    { text: 'Hoş geldiniz. Enerji size kalmış olabilir.', next: 'n1-leyla-order', choiceKey: 'n1-leyla-q1-welcome' },
    { text: 'Sadece yağmur ve ambiyans, ama hoş geldiniz.', next: 'n1-leyla-order', choiceKey: 'n1-leyla-q1-casual' }
  ]
};

DIALOGUE['n1-leyla-order'] = {
  id: 'n1-leyla-order', night: 1, character: 'leyla', speaker: 'Leyla',
  text: 'Bitter Soda isterim. Sadece soda ve bitter, sade ama etkili.',
  onEnter: 'serveDrink:n1-leyla',
  autoNext: 'n1-leyla-after'
};

DIALOGUE['n1-leyla-after'] = {
  id: 'n1-leyla-after', night: 1, character: 'leyla', speaker: 'Leyla',
  text: 'Bir gecelik bar, bir gecelik hikaye. Yarın gece de buraya geleceğimi söylemişimdir belki.',
  autoNext: 'night1-end'
};

DIALOGUE['night1-end'] = {
  id: 'night1-end', night: 1, speaker: 'Sahne Açıklaması',
  text: 'İlk gece sona erdi. Yağmur yavaşlayıp durdu. Sabah ışığı camları sarmış halde.',
  autoNext: 'night2-start'
};

DIALOGUE['night2-start'] = {
  id: 'night2-start', night: 2, speaker: 'Sahne Açıklaması',
  text: 'İkinci gece. Bar tekrar doluyor. Tanıdık yüzler kapıda.',
  sfx: 'door',
  autoNext: 'n2-ada-intro'
};

DIALOGUE['n2-ada-intro'] = {
  id: 'n2-ada-intro', night: 2, character: 'ada', speaker: 'Ada',
  text: 'Tekrar geldim. Dün geceki konuştuğumuz şeyleri hatırlıyor musunuz?',
  choices: [
    { text: 'Tabii ki, her kelimeyi.', next: 'n2-ada-remember', choiceKey: 'n2-ada-q1-yes', requireFlag: 'ada_opened' },
    { text: 'Günlük işlerin yoğunluğunda biraz unutmuş olabilirim.', next: 'n2-ada-forget', choiceKey: 'n2-ada-q1-no' }
  ]
};

DIALOGUE['n2-ada-remember'] = {
  id: 'n2-ada-remember', night: 2, character: 'ada', speaker: 'Ada',
  text: 'Sevindim. Dün geceki Gin Tonic iyiydi. Bugün biraz daha koyu bir şey isterim: Negroni.',
  onEnter: 'serveDrink:n2-ada',
  autoNext: 'n2-ada-after'
};

DIALOGUE['n2-ada-forget'] = {
  id: 'n2-ada-forget', night: 2, character: 'ada', speaker: 'Ada',
  text: 'Anlıyorum. Her gün birçok insan geçer buradan. Bugün Negroni istiyorum ama.',
  onEnter: 'serveDrink:n2-ada',
  autoNext: 'n2-ada-after'
};

DIALOGUE['n2-ada-after'] = {
  id: 'n2-ada-after', night: 2, character: 'ada', speaker: 'Ada',
  text: 'Bu kokteyl... eski bir agli. Bazen geçmişe dönmek, ilerlemenin tek yolu olabiliyor.',
  autoNext: 'n2-ruzgar-intro'
};

DIALOGUE['n2-ruzgar-intro'] = {
  id: 'n2-ruzgar-intro', night: 2, character: 'ruzgar', speaker: 'Rüzgâr',
  text: 'Gece derinleşti. Nar ekşili bir şeyler istiyorum, asidik ve canlı.',
  sfx: 'door',
  onEnter: 'serveDrink:n2-ruzgar',
  autoNext: 'n2-ruzgar-after'
};

DIALOGUE['n2-ruzgar-after'] = {
  id: 'n2-ruzgar-after', night: 2, character: 'ruzgar', speaker: 'Rüzgâr',
  text: 'Bu içecek dilsiz anlatıyor. Bazen sözlere ihtiyaç yok, sadece bir tat yeter.',
  autoNext: 'n2-leyla-intro'
};

DIALOGUE['n2-leyla-intro'] = {
  id: 'n2-leyla-intro', night: 2, character: 'leyla', speaker: 'Leyla',
  text: 'Merhaba tekrar. Bugün hafif bir şey istiyorum. Vermouth Spritz, efervescit.',
  sfx: 'door',
  onEnter: 'serveDrink:n2-leyla',
  autoNext: 'n2-leyla-after'
};

DIALOGUE['n2-leyla-after'] = {
  id: 'n2-leyla-after', night: 2, character: 'leyla', speaker: 'Leyla',
  text: 'Bu bar, benim için bir sığınak haline geliyor. Her gece biraz daha ev gibi hissediyorum.',
  autoNext: 'night2-end'
};

DIALOGUE['night2-end'] = {
  id: 'night2-end', night: 2, speaker: 'Sahne Açıklaması',
  text: 'İkinci gece de sona erdi. Yarın son gece, ve seçimlerinizin sonuçları açık hale gelecek.',
  autoNext: 'night3-start'
};

DIALOGUE['night3-start'] = {
  id: 'night3-start', night: 3, speaker: 'Sahne Açıklaması',
  text: 'Son gece. Barın en sıcak ışıkları yanar. Hepsi burada, son kez.',
  sfx: 'door',
  autoNext: 'n3-ada-intro'
};

DIALOGUE['n3-ada-intro'] = {
  id: 'n3-ada-intro', night: 3, character: 'ada', speaker: 'Ada',
  text: 'Son gece. İlk geceki gibi Gin Tonic isterim. Her şeyin başlangıcı olduğu bir yere dönmek istiyorum.',
  onEnter: 'serveDrink:n3-ada',
  autoNext: 'n3-ada-after'
};

DIALOGUE['n3-ada-after'] = {
  id: 'n3-ada-after', night: 3, character: 'ada', speaker: 'Ada',
  text: 'Teşekkürler. Bu bar, benim için bir turning point oldu. Gidiyorum ama geri döneceğimi biliyorum.',
  choices: [
    { text: 'Geri dönmenizi beklerim, Ada.', next: 'n3-ruzgar-intro', choiceKey: 'n3-ada-q2-welcome' },
    { text: 'Yolunuz açık olsun.', next: 'n3-ruzgar-intro', choiceKey: 'n3-ada-q2-bye' }
  ]
};

DIALOGUE['n3-ruzgar-intro'] = {
  id: 'n3-ruzgar-intro', night: 3, character: 'ruzgar', speaker: 'Rüzgâr',
  text: 'Rum Old Fashioned, son kez. Koyu, dumanlı, unutulmaz.',
  sfx: 'door',
  onEnter: 'serveDrink:n3-ruzgar',
  autoNext: 'n3-ruzgar-after'
};

DIALOGUE['n3-ruzgar-after'] = {
  id: 'n3-ruzgar-after', night: 3, character: 'ruzgar', speaker: 'Rüzgâr',
  text: 'Bu içecek benim hikayemi söylüyor. Her şeyin bir sonu olduğuna, ama sonların manalı olduğuna inanıyorum.',
  autoNext: 'n3-leyla-intro'
};

DIALOGUE['n3-leyla-intro'] = {
  id: 'n3-leyla-intro', night: 3, character: 'leyla', speaker: 'Leyla',
  text: 'Negroni istiyorum. Kırmızı tonlarda, güçlü ve kalıcı.',
  sfx: 'door',
  onEnter: 'serveDrink:n3-leyla',
  autoNext: 'n3-leyla-after'
};

DIALOGUE['n3-leyla-after'] = {
  id: 'n3-leyla-after', night: 3, character: 'leyla', speaker: 'Leyla',
  text: 'Bu üç gece benim için her şeydi. Teşekkürler, ustadan.',
  autoNext: 'ending-determine'
};

DIALOGUE['ending-determine'] = {
  id: 'ending-determine', night: 3, speaker: 'Sistem',
  text: 'Hikaye sona erdi. Seçimleriniz sonu belirliyor.',
  autoNext: 'ending'
};

