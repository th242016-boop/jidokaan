import type { Locale } from "./i18n";

type NoticeCopy = readonly [title: string, detail: string, example: string];

const COPY: Record<Locale, NoticeCopy> = {
  ko: [
    "색상 조합 주의사항",
    "예시처럼 여러 부위를 각각 다른 색으로 지정하면 제작이 어려울 수 있습니다. 주문 전 제작 가능 여부를 꼭 상담해 주세요.",
    "앞코는 주황색, 끈 주변은 초록색, 옆면은 보라색으로 지정한 복싱화 예시",
  ],
  en: [
    "Choosing your colors",
    "Designs with many different panel colors, like the one shown, can be difficult to make. Please contact us before ordering to confirm we can make yours.",
    "Boxing boot with an orange toe, green lace panels and purple side stripes",
  ],
  ja: [
    "配色についてのご注意",
    "写真のように多くのパーツをそれぞれ違う色にすると、製作が難しい場合があります。ご注文前に製作できるかご相談ください。",
    "つま先がオレンジ、靴ひも周りが緑、サイドのラインが紫のボクシングシューズ",
  ],
  zh: [
    "配色须知",
    "像图中这样给多个部位分别配上不同颜色，可能会增加制作难度。请在下单前联系我们，确认能否制作。",
    "拳击鞋示例：橙色鞋头、绿色鞋带孔饰片和紫色侧条纹",
  ],
  "zh-Hant": [
    "配色注意事項",
    "如圖中所示，多個部位各用不同顏色，可能會令製作變得困難。請在下單前聯絡我們，確認能否製作。",
    "拳擊鞋配色示例：橙色鞋頭、綠色鞋帶孔飾片和紫色側條紋",
  ],
  es: [
    "Antes de elegir los colores",
    "Combinar muchos colores en distintas piezas, como en la foto, puede dificultar la fabricación. Consúltanos antes de hacer el pedido para confirmar si podemos realizar tu diseño.",
    "Bota de boxeo con puntera naranja, laterales de los cordones verdes y franjas moradas",
  ],
  th: [
    "ข้อควรทราบในการเลือกสี",
    "การใช้สีต่างกันในหลายส่วนเหมือนในภาพอาจทำให้ผลิตได้ยาก โปรดติดต่อเราก่อนสั่งซื้อเพื่อยืนยันว่าสามารถผลิตตามแบบได้",
    "รองเท้ามวยที่มีหัวรองเท้าสีส้ม แผงร้อยเชือกสีเขียว และแถบด้านข้างสีม่วง",
  ],
  fr: [
    "Avant de choisir vos couleurs",
    "Utiliser autant de couleurs que sur la photo sur différentes pièces peut compliquer la fabrication. Contactez-nous avant de commander pour vérifier que votre modèle est réalisable.",
    "Chaussure de boxe à bout orange, avec des empiècements verts autour des lacets et des bandes latérales violettes",
  ],
  de: [
    "Hinweis zur Farbwahl",
    "Wenn viele Teile wie auf dem Foto unterschiedliche Farben haben, kann die Anfertigung schwierig sein. Bitte klären Sie vor der Bestellung mit uns, ob Ihr Entwurf umsetzbar ist.",
    "Boxschuh mit orangefarbener Spitze, grünen Schnürleisten und violetten Seitenstreifen",
  ],
  ru: [
    "О выборе цветов",
    "Если выбрать отдельный цвет для каждой детали, как на фото, изготовить такую модель может быть сложно. Перед заказом уточните у нас, сможем ли мы выполнить ваш дизайн.",
    "Боксёрка с оранжевым носком, зелёными деталями у шнуровки и фиолетовыми полосами по бокам",
  ],
  it: [
    "Prima di scegliere i colori",
    "Combinare tanti colori su parti diverse, come nella foto, può rendere difficile la realizzazione. Contattaci prima di ordinare per verificare se possiamo realizzare il tuo modello.",
    "Scarpa da boxe con punta arancione, inserti verdi intorno ai lacci e strisce laterali viola",
  ],
  pt: [
    "Antes de escolher as cores",
    "Usar uma cor diferente em cada parte, como na foto, pode dificultar a fabricação. Antes de fazer o pedido, entre em contato para confirmar se podemos produzir o seu modelo.",
    "Bota de boxe com biqueira laranja, painéis verdes junto aos cadarços e faixas laterais roxas",
  ],
  tr: [
    "Renk seçimi hakkında",
    "Fotoğraftaki gibi birçok parçada farklı renkler kullanmak üretimi zorlaştırabilir. Sipariş vermeden önce tasarımınızın üretilebilirliğini bizimle görüşün.",
    "Burun kısmı turuncu, bağcık çevresi yeşil ve yan şeritleri mor olan bir boks ayakkabısı",
  ],
  uz: [
    "Rang tanlash haqida",
    "Rasmdagidek ko‘p qismlar uchun alohida rang tanlash poyabzalni tayyorlashni qiyinlashtirishi mumkin. Buyurtma berishdan oldin dizayningizni tayyorlash mumkinligini biz bilan aniqlashtiring.",
    "Tumshug‘i to‘q sariq, bog‘ich atrofi yashil va yon chiziqlari binafsha rangli boks poyabzali",
  ],
  hi: [
    "रंग चुनने से पहले",
    "तस्वीर की तरह कई हिस्सों के लिए अलग-अलग रंग चुनने पर जूता बनाना मुश्किल हो सकता है। ऑर्डर देने से पहले हमसे पूछ लें कि आपका डिज़ाइन बनाया जा सकता है या नहीं।",
    "बॉक्सिंग जूता जिसका अगला हिस्सा नारंगी है, फ़ीतों के आसपास हरा रंग है और किनारों पर बैंगनी धारियाँ हैं",
  ],
  tl: [
    "Bago pumili ng mga kulay",
    "Maaaring mahirap gawin ang disenyo kung magkakaiba ang kulay ng maraming bahagi, gaya ng nasa larawan. Makipag-ugnayan muna sa amin bago umorder para makumpirmang kaya naming gawin ang disenyo mo.",
    "Sapatos na pamboksing na may kahel na dulo, berdeng bahagi sa paligid ng sintas at lilang guhit sa gilid",
  ],
  ar: [
    "قبل اختيار الألوان",
    "قد يصعب تنفيذ التصميم إذا خُصّص لون مختلف لكل جزء، كما في الصورة. يرجى التواصل معنا قبل الطلب للتأكد من إمكانية تنفيذه.",
    "حذاء ملاكمة بمقدمة برتقالية وأجزاء خضراء حول الرباط وخطوط جانبية بنفسجية",
  ],
};

export function simulatorColorNoticeCopy(locale: string) {
  const [title, detail, example] = Object.hasOwn(COPY, locale) ? COPY[locale as Locale] : COPY.en;
  return { title, detail, example };
}
