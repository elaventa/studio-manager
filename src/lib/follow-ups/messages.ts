// Follow-up message text in English, Hindi and Malayalam.
//
// The rules a business starts with (seed_follow_up_rules in the schema) are
// in English. When a rule still has its original English wording, the Hindi
// and Malayalam versions below are offered too. A rule the owner has
// rewritten is sent in its own wording only.
//
// Translations: drafted for the pilot. Have a native speaker at the studio
// read them before real clients receive them.

export const MESSAGE_LANGUAGES = [
  { code: "en", label: "English" },
  { code: "hi", label: "हिन्दी" },
  { code: "ml", label: "മലയാളം" },
] as const;
export type MessageLanguage = (typeof MESSAGE_LANGUAGES)[number]["code"];

const DEFAULTS: { en: string; hi: string; ml: string }[] = [
  {
    en: "Hi {{first_name}}, thanks for visiting {{business_name}}! Day 1 care: wash gently twice a day with mild soap, pat dry, thin layer of the balm. Message us if anything worries you.",
    hi: "नमस्ते {{first_name}}, {{business_name}} आने के लिए धन्यवाद! पहले दिन की देखभाल: दिन में दो बार हल्के साबुन से धीरे से धोएँ, थपथपाकर सुखाएँ, और बाम की पतली परत लगाएँ। कोई भी चिंता हो तो हमें मैसेज करें।",
    ml: "നമസ്കാരം {{first_name}}, {{business_name}} സന്ദർശിച്ചതിന് നന്ദി! ഒന്നാം ദിവസത്തെ പരിചരണം: ദിവസം രണ്ടു തവണ വീര്യം കുറഞ്ഞ സോപ്പ് ഉപയോഗിച്ച് മെല്ലെ കഴുകുക, ഒപ്പിയെടുത്ത് ഉണക്കുക, ബാം നേർത്തതായി പുരട്ടുക. എന്തെങ്കിലും സംശയമുണ്ടെങ്കിൽ ഞങ്ങൾക്ക് മെസേജ് ചെയ്യുക.",
  },
  {
    en: "Hi {{first_name}}, day 3 check-in from {{branch_name}}. Some peeling or itching is normal. Don't scratch, keep it out of the sun and the sea.",
    hi: "नमस्ते {{first_name}}, {{branch_name}} से तीसरे दिन का हालचाल। थोड़ी पपड़ी उतरना या खुजली होना सामान्य है। खुजाएँ नहीं, और इसे धूप और समुद्र के पानी से दूर रखें।",
    ml: "നമസ്കാരം {{first_name}}, {{branch_name}} ൽ നിന്ന് മൂന്നാം ദിവസത്തെ അന്വേഷണം. തൊലി അടർന്നുപോകുന്നതും ചൊറിച്ചിലും സാധാരണമാണ്. ചൊറിയരുത്, വെയിലിലും കടലിലും നിന്ന് അകറ്റി നിർത്തുക.",
  },
  {
    en: "Hi {{first_name}}, one week in! How is it healing? Reply here with any questions.",
    hi: "नमस्ते {{first_name}}, एक हफ़्ता हो गया! टैटू कैसे ठीक हो रहा है? कोई सवाल हो तो यहीं जवाब दें।",
    ml: "നമസ്കാരം {{first_name}}, ഒരാഴ്ചയായി! എങ്ങനെയുണ്ട് ഉണങ്ങുന്നത്? എന്തെങ്കിലും ചോദ്യമുണ്ടെങ്കിൽ ഇവിടെ മറുപടി അയയ്ക്കുക.",
  },
  {
    en: "Hi {{first_name}}, we hope you love your new ink from {{artist_name}}! If you have a minute, a Google review helps us a lot: {{review_link}}",
    hi: "नमस्ते {{first_name}}, उम्मीद है आपको {{artist_name}} का बनाया नया टैटू पसंद आया! अगर एक मिनट हो, तो Google रिव्यू से हमें बहुत मदद मिलती है: {{review_link}}",
    ml: "നമസ്കാരം {{first_name}}, {{artist_name}} ചെയ്ത പുതിയ ടാറ്റൂ നിങ്ങൾക്ക് ഇഷ്ടമായെന്ന് കരുതുന്നു! ഒരു മിനിറ്റുണ്ടെങ്കിൽ, ഒരു Google റിവ്യൂ ഞങ്ങൾക്ക് വലിയ സഹായമാണ്: {{review_link}}",
  },
  {
    en: "Hi {{first_name}}, it should be fully healed now. Could you send us a photo? We'd love to see it.",
    hi: "नमस्ते {{first_name}}, अब तक यह पूरी तरह ठीक हो गया होगा। क्या आप हमें एक फ़ोटो भेज सकते हैं? हमें देखकर बहुत खुशी होगी।",
    ml: "നമസ്കാരം {{first_name}}, ഇപ്പോൾ പൂർണ്ണമായും ഉണങ്ങിയിട്ടുണ്ടാകും. ഒരു ഫോട്ടോ അയച്ചുതരാമോ? കാണാൻ ഞങ്ങൾക്ക് ആഗ്രഹമുണ്ട്.",
  },
];

/** Added to aftercare messages that don't place {{pass_link}} themselves. */
const PASS_LINE: Record<MessageLanguage, string> = {
  en: "Your care guide, visits and photos: {{pass_link}}",
  hi: "आपकी देखभाल गाइड, विज़िट और फ़ोटो: {{pass_link}}",
  ml: "നിങ്ങളുടെ പരിചരണ ഗൈഡ്, സന്ദർശനങ്ങൾ, ഫോട്ടോകൾ: {{pass_link}}",
};

const OUR_ARTIST: Record<MessageLanguage, string> = { en: "our artist", hi: "हमारे आर्टिस्ट", ml: "ഞങ്ങളുടെ ആർട്ടിസ്റ്റ്" };

export type MessageValues = {
  first_name: string;
  artist_name: string | null;
  branch_name: string;
  business_name: string;
  review_link: string | null;
  pass_link: string | null;
};

/** The rule's wording in each language we can offer (English is always there). */
export function templatesFor(template: string): Partial<Record<MessageLanguage, string>> {
  const known = DEFAULTS.find((d) => d.en === template.trim());
  return known ? { ...known } : { en: template };
}

export function fillMessage(
  template: string,
  lang: MessageLanguage,
  purpose: string,
  v: MessageValues,
): string {
  let text = template;
  if (purpose === "aftercare" && v.pass_link && !text.includes("{{pass_link}}")) text += "\n\n" + PASS_LINE[lang];
  return text
    .replaceAll("{{first_name}}", v.first_name)
    .replaceAll("{{artist_name}}", v.artist_name ?? OUR_ARTIST[lang])
    .replaceAll("{{branch_name}}", v.branch_name)
    .replaceAll("{{business_name}}", v.business_name)
    .replaceAll("{{review_link}}", v.review_link ?? "")
    .replaceAll("{{pass_link}}", v.pass_link ?? "")
    .trim();
}

export function firstName(fullName: string) {
  return fullName.trim().split(/\s+/)[0] ?? fullName;
}

/** wa.me link: the number in international form without "+", and the text URL-encoded. */
export function whatsappLink(phoneE164: string, text: string) {
  return `https://wa.me/${phoneE164.replace(/[^\d]/g, "")}?text=${encodeURIComponent(text)}`;
}
