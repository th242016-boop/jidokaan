type LiveChatCopy = {
  title: string;
  start: string;
  retry: string;
  intro: string;
  shipping: string;
  order: string;
  input: string;
  send: string;
  busy: string;
  error: string;
  limit: string;
  contact: string;
  privacy: string;
};

const copy: Record<string, LiveChatCopy> = {
  ko: {
    start: "배송지를 선택하면 AI 상담이 시작돼요.", retry: "상담 다시 연결하기",
    title: "실시간 상담", intro: "지도칸 AI가 배송과 주문을 안내해 드려요.", shipping: "배송 가능 국가", order: "주문 방법",
    input: "메시지 입력", send: "보내기", busy: "답변을 작성하고 있어요…", error: "답변을 불러오지 못했어요. 다시 보내 주세요.",
    limit: "잠시 후 다시 보내 주세요.", contact: "고객센터에 문의", privacy: "메시지는 OpenAI로 전송됩니다. 개인정보는 입력하지 마세요.",
  },
  en: {
    start: "Choose your delivery country to start chatting.", retry: "Reconnect to chat",
    title: "Live Chat", intro: "Ask our AI assistant about shipping or orders.", shipping: "Where do you ship?", order: "How to order",
    input: "Type a message", send: "Send", busy: "Writing a reply…", error: "We couldn’t get a reply. Please try sending again.",
    limit: "Please wait a moment and try again.", contact: "Contact our team", privacy: "Messages are sent to OpenAI. Please leave out personal details.",
  },
  es: {
    start: "Elige el país de envío para iniciar el chat.", retry: "Volver a conectar el chat",
    title: "Chat en vivo", intro: "Pregunta a nuestra IA sobre envíos y pedidos.", shipping: "¿A dónde envían?", order: "Cómo hacer un pedido",
    input: "Escribe un mensaje", send: "Enviar", busy: "Escribiendo la respuesta…", error: "No se pudo recibir una respuesta. Vuelve a enviar el mensaje.",
    limit: "Espera un momento y vuelve a intentarlo.", contact: "Contactar con el equipo", privacy: "Los mensajes se envían a OpenAI. Evita incluir datos personales.",
  },
  ja: {
    start: "お届け先の国・地域を選ぶとチャットを開始できます。", retry: "チャットに再接続",
    title: "チャットで相談", intro: "配送やご注文についてAIがご案内します。", shipping: "配送可能な国", order: "注文方法",
    input: "メッセージを入力", send: "送信", busy: "回答を作成しています…", error: "回答を取得できませんでした。もう一度送信してください。",
    limit: "少し時間をおいて再度お試しください。", contact: "担当者に問い合わせる", privacy: "メッセージはOpenAIに送信されます。個人情報の入力はお控えください。",
  },
  th: {
    start: "เลือกประเทศปลายทางเพื่อเริ่มแชต", retry: "เชื่อมต่อแชตอีกครั้ง",
    title: "แชตสด", intro: "สอบถาม AI ของเราเรื่องการจัดส่งและการสั่งซื้อ", shipping: "จัดส่งไปประเทศใดบ้าง", order: "วิธีสั่งซื้อ",
    input: "พิมพ์ข้อความ", send: "ส่ง", busy: "กำลังเขียนคำตอบ…", error: "ไม่สามารถรับคำตอบได้ โปรดลองส่งอีกครั้ง",
    limit: "กรุณารอสักครู่แล้วลองอีกครั้ง", contact: "ติดต่อเจ้าหน้าที่", privacy: "ข้อความจะถูกส่งไปยัง OpenAI กรุณาอย่าใส่ข้อมูลส่วนตัว",
  },
  fr: {
    start: "Choisissez le pays de livraison pour discuter.", retry: "Se reconnecter au chat",
    title: "Discussion en direct", intro: "Posez vos questions sur la livraison et les commandes à notre IA.", shipping: "Pays de livraison", order: "Comment commander",
    input: "Votre message", send: "Envoyer", busy: "Rédaction de la réponse…", error: "La réponse n’a pas pu être chargée. Renvoyez votre message.",
    limit: "Patientez un instant avant de réessayer.", contact: "Contacter notre équipe", privacy: "Les messages sont transmis à OpenAI. Évitez les données personnelles.",
  },
  de: {
    start: "Wähle dein Lieferland, um den Chat zu starten.", retry: "Chat neu verbinden",
    title: "Live-Chat", intro: "Frag unsere KI zu Versand und Bestellung.", shipping: "Lieferländer", order: "So bestellst du",
    input: "Nachricht eingeben", send: "Senden", busy: "Antwort wird erstellt…", error: "Die Antwort konnte nicht geladen werden. Bitte sende die Nachricht erneut.",
    limit: "Bitte warte einen Moment und versuche es erneut.", contact: "Unser Team kontaktieren", privacy: "Nachrichten gehen an OpenAI. Bitte keine persönlichen Daten eingeben.",
  },
  zh: {
    start: "请选择收货国家或地区，开始咨询。", retry: "重新连接",
    title: "在线咨询", intro: "我们的 AI 助手可以解答配送和下单问题。", shipping: "可配送的国家", order: "如何下单",
    input: "输入消息", send: "发送", busy: "正在回复…", error: "未能获取回复，请重新发送。",
    limit: "请稍后再试。", contact: "联系工作人员", privacy: "消息会发送至 OpenAI，请勿输入个人信息。",
  },
  "zh-Hant": {
    start: "請選擇收貨國家或地區，開始查詢。", retry: "重新連線",
    title: "即時查詢", intro: "我們的 AI 助手可以解答送貨和訂購問題。", shipping: "可配送的國家", order: "如何訂購",
    input: "輸入訊息", send: "傳送", busy: "正在回覆…", error: "未能取得回覆，請重新傳送。",
    limit: "請稍後再試。", contact: "聯絡客服人員", privacy: "訊息會傳送至 OpenAI，請勿輸入個人資料。",
  },
  ru: {
    start: "Выберите страну доставки, чтобы начать чат.", retry: "Подключиться снова",
    title: "Онлайн-чат", intro: "Спросите нашего ИИ о доставке и заказе.", shipping: "Страны доставки", order: "Как заказать",
    input: "Введите сообщение", send: "Отправить", busy: "Готовим ответ…", error: "Не удалось получить ответ. Отправьте сообщение ещё раз.",
    limit: "Подождите немного и попробуйте снова.", contact: "Связаться с командой", privacy: "Сообщения передаются OpenAI. Не указывайте личные данные.",
  },
  it: {
    start: "Scegli il paese di consegna per avviare la chat.", retry: "Riconnetti la chat",
    title: "Chat dal vivo", intro: "Chiedi alla nostra IA informazioni su spedizioni e ordini.", shipping: "Dove spedite?", order: "Come ordinare",
    input: "Scrivi un messaggio", send: "Invia", busy: "Risposta in preparazione…", error: "Non è stato possibile ricevere una risposta. Invia di nuovo il messaggio.",
    limit: "Attendi un momento e riprova.", contact: "Contatta il team", privacy: "I messaggi vengono inviati a OpenAI. Evita di inserire dati personali.",
  },
  pt: {
    start: "Escolha o país de entrega para iniciar o chat.", retry: "Reconectar ao chat",
    title: "Chat ao vivo", intro: "Pergunte à nossa IA sobre entregas e pedidos.", shipping: "Países de entrega", order: "Como comprar",
    input: "Escreva uma mensagem", send: "Enviar", busy: "Preparando a resposta…", error: "Não foi possível obter uma resposta. Envie a mensagem novamente.",
    limit: "Aguarde um momento e tente de novo.", contact: "Fale com a equipe", privacy: "As mensagens são enviadas à OpenAI. Não inclua dados pessoais.",
  },
  tr: {
    start: "Sohbeti başlatmak için teslimat ülkesini seçin.", retry: "Sohbete yeniden bağlan",
    title: "Canlı sohbet", intro: "Teslimat ve siparişleri yapay zekâ asistanımıza sorun.", shipping: "Teslimat ülkeleri", order: "Nasıl sipariş verilir?",
    input: "Mesaj yazın", send: "Gönder", busy: "Yanıt hazırlanıyor…", error: "Yanıt alınamadı. Lütfen mesajı tekrar gönderin.",
    limit: "Lütfen biraz bekleyip tekrar deneyin.", contact: "Ekibimize ulaşın", privacy: "Mesajlar OpenAI’a gönderilir. Kişisel bilgilerinizi paylaşmayın.",
  },
  uz: {
    start: "Suhbatni boshlash uchun yetkazib berish mamlakatini tanlang.", retry: "Suhbatga qayta ulanish",
    title: "Jonli chat", intro: "Yetkazib berish va buyurtma haqida AI yordamchimizdan so‘rang.", shipping: "Qaysi davlatlarga?", order: "Buyurtma berish",
    input: "Xabar yozing", send: "Yuborish", busy: "Javob yozilmoqda…", error: "Javob olinmadi. Xabarni qayta yuboring.",
    limit: "Biroz kutib, qayta urinib ko‘ring.", contact: "Jamoamiz bilan bog‘lanish", privacy: "Xabarlar OpenAI’ga yuboriladi. Shaxsiy ma’lumotlarni kiritmang.",
  },
  hi: {
    start: "चैट शुरू करने के लिए डिलीवरी का देश चुनें।", retry: "चैट से फिर जुड़ें",
    title: "लाइव चैट", intro: "डिलीवरी और ऑर्डर के बारे में हमारे AI सहायक से पूछें।", shipping: "डिलीवरी वाले देश", order: "ऑर्डर कैसे करें",
    input: "संदेश लिखें", send: "भेजें", busy: "जवाब लिखा जा रहा है…", error: "जवाब नहीं मिल पाया। कृपया संदेश दोबारा भेजें।",
    limit: "कुछ देर रुककर फिर कोशिश करें।", contact: "हमारी टीम से संपर्क करें", privacy: "संदेश OpenAI को भेजे जाते हैं। निजी जानकारी साझा न करें।",
  },
  tl: {
    start: "Piliin ang bansang paghahatiran para simulan ang chat.", retry: "Kumonekta ulit sa chat",
    title: "Live chat", intro: "Magtanong sa aming AI tungkol sa pagpapadala at pag-order.", shipping: "Saan kayo nagpapadala?", order: "Paano umorder",
    input: "Mag-type ng mensahe", send: "Ipadala", busy: "Inihahanda ang sagot…", error: "Hindi nakuha ang sagot. Pakipadala muli ang mensahe.",
    limit: "Maghintay sandali at subukang muli.", contact: "Makipag-ugnayan sa amin", privacy: "Ipinapadala ang mga mensahe sa OpenAI. Huwag isama ang personal na detalye.",
  },
};

export function liveChatCopy(locale: string) {
  return copy[locale] ?? copy.en;
}
