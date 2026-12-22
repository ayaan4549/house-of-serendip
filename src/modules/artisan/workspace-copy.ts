// Artisan workspace labels in English, Sinhala and Tamil. Sinhala and Tamil must be reviewed by
// competent native speakers before formal use, especially money and agreement wording.
import type { ArtisanLocale } from "./locales";

const W = {
  workspace: ["My artisan workspace", "මගේ ශිල්පී වැඩබිම", "எனது கைவினைஞர் பணியிடம்"],
  overview: ["Overview", "සාරාංශය", "மேலோட்டம்"],
  profile: ["My profile", "මගේ පැතිකඩ", "எனது சுயவிவரம்"],
  products: ["My products", "මගේ නිෂ්පාදන", "எனது தயாரிப்புகள்"],
  stock: ["My stock", "මගේ තොග", "எனது இருப்பு"],
  shipments: ["My shipments", "මගේ නැව්ගත කිරීම්", "எனது ஏற்றுமதிகள்"],
  sales: ["My sales", "මගේ විකුණුම්", "எனது விற்பனை"],
  earnings: ["My earnings", "මගේ ඉපැයීම්", "எனது வருவாய்"],
  settlements: ["My settlements", "මගේ ගෙවීම් බේරුම්කරණ", "எனது தீர்வுகள்"],
  agreements: ["My agreements", "මගේ ගිවිසුම්", "எனது ஒப்பந்தங்கள்"],
  messages: ["Messages", "පණිවිඩ", "செய்திகள்"],
  help: ["Help and support", "උදව් සහ සහාය", "உதவி மற்றும் ஆதரவு"],
  publicRef: ["Your artisan reference", "ඔබේ ශිල්පී යොමු අංකය", "உங்கள் கைவினைஞர் குறிப்பு"],
  verification: ["Identity check", "අනන්‍යතා පරීක්ෂාව", "அடையாளச் சரிபார்ப்பு"],
  supplierStatus: ["Supplier status", "සැපයුම්කරු තත්ත්වය", "வழங்குநர் நிலை"],
  agreementStatus: ["Agreement", "ගිවිසුම", "ஒப்பந்தம்"],
  signed: ["Signed", "අත්සන් කර ඇත", "கையொப்பமிடப்பட்டது"],
  toSign: ["Waiting for you", "ඔබ බලාපොරොත්තුවෙන්", "உங்களுக்காக காத்திருக்கிறது"],
  none: ["None yet", "තවම නැත", "இன்னும் இல்லை"],
  verified: ["Verified", "තහවුරු කර ඇත", "சரிபார்க்கப்பட்டது"],
  notChecked: ["Not checked yet", "තවම පරීක්ෂා කර නැත", "இன்னும் சரிபார்க்கப்படவில்லை"],
  submitted: ["Products submitted", "ඉදිරිපත් කළ නිෂ්පාදන", "சமர்ப்பித்த தயாரிப்புகள்"],
  approvedProducts: ["Approved products", "අනුමත නිෂ්පාදන", "அங்கீகரிக்கப்பட்ட தயாரிப்புகள்"],
  pending: [
    "Waiting for approval",
    "අනුමැතිය බලාපොරොත්තුවෙන්",
    "அங்கீகாரத்துக்குக் காத்திருக்கிறது",
  ],
  slStock: [
    "At the Sri Lanka collection centre",
    "ශ්‍රී ලංකා එකතු කිරීමේ මධ්‍යස්ථානයේ",
    "இலங்கை சேகரிப்பு மையத்தில்",
  ],
  inTransit: [
    "On the way to the UK",
    "එක්සත් රාජධානියට යන ගමනේ",
    "ஐக்கிய இராச்சியத்துக்குச் செல்லும் வழியில்",
  ],
  ukStock: ["Held in the UK", "එක්සත් රාජධානියේ ඇති", "ஐக்கிய இராச்சியத்தில் உள்ளவை"],
  ukAvailable: [
    "Available to buy in the UK",
    "එක්සත් රාජධානියේ මිලදී ගත හැකි",
    "ஐக்கிய இராச்சியத்தில் வாங்கக் கிடைப்பவை",
  ],
  unitsSold: ["Pieces sold", "විකුණූ කෑලි", "விற்கப்பட்ட துண்டுகள்"],
  owed: ["Still to be paid to you", "ඔබට තවම ගෙවිය යුතු", "உங்களுக்கு இன்னும் செலுத்த வேண்டியது"],
  approvedSettlements: ["Approved settlements", "අනුමත බේරුම්කරණ", "அங்கீகரிக்கப்பட்ட தீர்வுகள்"],
  received: ["Payments received", "ලැබුණු ගෙවීම්", "பெற்ற கொடுப்பனவுகள்"],
  recent: ["Recent notices", "මෑත දැනුම්දීම්", "சமீபத்திய அறிவிப்புகள்"],
  markRead: ["Mark all as read", "සියල්ල කියවූ ලෙස සලකුණු කරන්න", "அனைத்தையும் படித்ததாகக் குறி"],
  salesChart: ["Pieces sold each month", "මාසිකව විකුණූ කෑලි", "மாதந்தோறும் விற்கப்பட்ட துண்டுகள்"],
  earningsChart: ["Earnings each month", "මාසික ඉපැයීම්", "மாதாந்திர வருவாய்"],
  journey: ["Where your pieces are", "ඔබේ කෑලි ඇති තැන", "உங்கள் துண்டுகள் எங்கே உள்ளன"],
  print: ["Print my statement", "මගේ ප්‍රකාශය මුද්‍රණය කරන්න", "எனது அறிக்கையை அச்சிடுக"],
  addNicTitle: [
    "Sign in with your NIC number",
    "ඔබේ හැඳුනුම්පත් අංකයෙන් පිවිසෙන්න",
    "உங்கள் அடையாள அட்டை எண்ணுடன் உள்நுழைக",
  ],
  addNicHelp: [
    "Add your NIC number to sign in with it later. Your account, products and payments stay exactly as they are. NIC sign-in starts after our team checks your identity.",
    "පසුව පිවිසීමට ඔබේ හැඳුනුම්පත් අංකය එක් කරන්න. ඔබේ ගිණුම, නිෂ්පාදන සහ ගෙවීම් වෙනස් නොවේ. අපේ කණ්ඩායම ඔබේ අනන්‍යතාව පරීක්ෂා කළ පසු හැඳුනුම්පත් අංකයෙන් පිවිසිය හැක.",
    "பின்னர் உள்நுழைய உங்கள் அடையாள அட்டை எண்ணைச் சேர்க்கவும். உங்கள் கணக்கு, தயாரிப்புகள் மற்றும் கொடுப்பனவுகள் மாறாது. எங்கள் குழு உங்கள் அடையாளத்தைச் சரிபார்த்த பின் உள்நுழையலாம்.",
  ],
  nic: ["NIC number", "හැඳුනුම්පත් අංකය", "அடையாள அட்டை எண்"],
  dob: ["Date of birth", "උපන් දිනය", "பிறந்த திகதி"],
  fullName: [
    "Full name as on the NIC",
    "හැඳුනුම්පතේ ඇති සම්පූර්ණ නම",
    "அடையாள அட்டையில் உள்ள முழுப் பெயர்",
  ],
  currentPassword: ["Your current password", "ඔබේ වත්මන් මුරපදය", "உங்கள் தற்போதைய கடவுச்சொல்"],
  addNic: ["Add my NIC number", "මගේ හැඳුනුම්පත් අංකය එක් කරන්න", "எனது அடையாள அட்டை எண்ணைச் சேர்"],
  nicAdded: [
    "NIC number added. Our team will check it.",
    "හැඳුනුම්පත් අංකය එක් කළා. අපේ කණ්ඩායම එය පරීක්ෂා කරයි.",
    "அடையாள அட்டை எண் சேர்க்கப்பட்டது. எங்கள் குழு சரிபார்க்கும்.",
  ],
  helpIntro: [
    "Our Sri Lanka operations team can help with anything: registering products, bringing goods to the collection centre, or resetting your password. They will never ask for your password.",
    "අපේ ශ්‍රී ලංකා මෙහෙයුම් කණ්ඩායමට ඕනෑම දෙයකට උදව් කළ හැක: නිෂ්පාදන ලියාපදිංචිය, භාණ්ඩ එකතු කිරීමේ මධ්‍යස්ථානයට ගෙන ඒම හෝ මුරපදය යළි සැකසීම. ඔවුන් කිසිදා ඔබේ මුරපදය ඉල්ලන්නේ නැත.",
    "எங்கள் இலங்கை செயற்பாட்டுக் குழு எதற்கும் உதவும்: தயாரிப்புப் பதிவு, பொருட்களை சேகரிப்பு மையத்துக்குக் கொண்டுவருதல் அல்லது கடவுச்சொல்லை மீட்டமைத்தல். அவர்கள் ஒருபோதும் உங்கள் கடவுச்சொல்லைக் கேட்க மாட்டார்கள்.",
  ],
  helpPassword: ["Forgotten your password?", "මුරපදය අමතකද?", "கடவுச்சொல்லை மறந்துவிட்டீர்களா?"],
  helpCode: [
    "I have an activation or recovery code",
    "මට සක්‍රීය කිරීමේ හෝ ප්‍රතිසාධන කේතයක් ඇත",
    "என்னிடம் செயல்படுத்தும் அல்லது மீட்புக் குறியீடு உள்ளது",
  ],
  helpContact: ["Write to us", "අපට ලියන්න", "எங்களுக்கு எழுதுங்கள்"],
  outstandingNote: [
    "This is your earnings at the agreed price, less payments already recorded. Money is only shown as paid once it has actually been sent.",
    "මෙය එකඟ වූ මිලට ඔබේ ඉපැයීම් වලින් දැනටමත් වාර්තා කළ ගෙවීම් අඩු කළ ප්‍රමාණයයි. මුදල් සැබවින්ම යැවූ පසුව පමණක් ගෙවූ ලෙස පෙන්වයි.",
    "இது ஒப்புக்கொண்ட விலையில் உங்கள் வருவாயிலிருந்து ஏற்கனவே பதிவான கொடுப்பனவுகளைக் கழித்த தொகை. பணம் உண்மையில் அனுப்பப்பட்ட பின்னரே செலுத்தப்பட்டதாகக் காட்டப்படும்.",
  ],
} as const;

export const LIFECYCLE_TEXT: Record<string, [string, string, string]> = {
  atArtisan: ["With you", "ඔබ ළඟ", "உங்களிடம்"],
  awaitingLocalInspection: [
    "Being checked (SL)",
    "පරීක්ෂා කෙරේ (ශ්‍රී)",
    "சரிபார்க்கப்படுகிறது (இல)",
  ],
  approvedForExport: ["Ready to ship (SL)", "යැවීමට සූදානම් (ශ්‍රී)", "அனுப்பத் தயார் (இல)"],
  allocated: ["Packed for shipment", "නැව්ගත කිරීමට ඇසුරුම්", "ஏற்றுமதிக்கு பொதி"],
  dispatched: ["Dispatched", "යවා ඇත", "அனுப்பப்பட்டது"],
  inTransit: ["In transit", "ගමනේ", "போக்குவரத்தில்"],
  ukInspection: ["Being checked (UK)", "පරීක්ෂා කෙරේ (එ.රා.)", "சரிபார்க்கப்படுகிறது (ஐ.இ)"],
  available: ["On sale (UK)", "විකිණීමට (එ.රා.)", "விற்பனையில் (ஐ.இ)"],
  reserved: ["Ordered", "ඇණවුම් කළ", "ஆர்டர் செய்யப்பட்டது"],
  picked: ["Being packed", "ඇසුරුම් කෙරේ", "பொதி செய்யப்படுகிறது"],
  sold: ["Sold", "විකුණා ඇත", "விற்கப்பட்டது"],
  adjusted: ["Returned or damaged", "ආපසු හෝ හානි", "திரும்பியது அல்லது சேதம்"],
};

const index: Record<ArtisanLocale, 0 | 1 | 2> = { en: 0, si: 1, ta: 2 };
export type WorkspaceWord = keyof typeof W;
export const workspaceText = (lang: ArtisanLocale) => (key: WorkspaceWord) => W[key][index[lang]];
export const lifecycleLabels = (lang: ArtisanLocale) =>
  Object.fromEntries(Object.entries(LIFECYCLE_TEXT).map(([k, v]) => [k, v[index[lang]]]));
