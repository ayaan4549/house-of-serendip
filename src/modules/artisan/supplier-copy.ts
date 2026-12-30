// English, Sinhala and Tamil text for the live supplier portal.
// Sinhala and Tamil wording must be reviewed by native speakers before formal (financial/legal) use.
import type { ArtisanLocale } from "./locales";

const W = {
  title: ["Supplier portal", "සැපයුම්කරුවන්ගේ ද්වාරය", "வழங்குநர் தளம்"],
  language: ["Language", "භාෂාව", "மொழி"],
  signIn: ["Sign in", "පිවිසෙන්න", "உள்நுழைக"],
  register: [
    "Register as a supplier",
    "සැපයුම්කරුවෙකු ලෙස ලියාපදිංචි වන්න",
    "வழங்குநராக பதிவு செய்க",
  ],
  email: ["Email", "විද්‍යුත් තැපෑල", "மின்னஞ்சல்"],
  password: [
    "Password (at least 12 characters)",
    "මුරපදය (අවම අකුරු 12)",
    "கடவுச்சொல் (குறைந்தது 12 எழுத்துகள்)",
  ],
  displayName: [
    "Your name or workshop name",
    "ඔබගේ නම හෝ වැඩමුළුවේ නම",
    "உங்கள் பெயர் அல்லது பட்டறையின் பெயர்",
  ],
  legalName: ["Legal name (as on ID or registration)", "නීත්‍යානුකූල නම", "சட்டப்பூர்வ பெயர்"],
  tradingName: ["Trading name", "වෙළඳ නාමය", "வணிகப் பெயர்"],
  brandName: [
    "Brand name shown to customers",
    "පාරිභෝගිකයන්ට පෙන්වන සන්නාම නාමය",
    "வாடிக்கையாளர்களுக்குக் காட்டப்படும் வர்த்தகப் பெயர்",
  ],
  district: ["District", "දිස්ත්‍රික්කය", "மாவட்டம்"],
  phone: ["Phone (private)", "දුරකථන (පෞද්ගලික)", "தொலைபேசி (தனிப்பட்டது)"],
  craft: ["Your craft", "ඔබගේ ශිල්පය", "உங்கள் கைவினை"],
  registrationRef: [
    "Business registration number (if any)",
    "ව්‍යාපාර ලියාපදිංචි අංකය (ඇත්නම්)",
    "வணிகப் பதிவு எண் (இருந்தால்)",
  ],
  story: ["Your story (optional)", "ඔබගේ කතාව (අමතර)", "உங்கள் கதை (விருப்பம்)"],
  consent: [
    "I agree that my brand name and story may be shown on House of Serendip product pages.",
    "මගේ සන්නාම නාමය සහ කතාව House of Serendip නිෂ්පාදන පිටුවල පෙන්වීමට මම එකඟ වෙමි.",
    "எனது வர்த்தகப் பெயரும் கதையும் House of Serendip தயாரிப்புப் பக்கங்களில் காட்டப்பட நான் ஒப்புக்கொள்கிறேன்.",
  ],
  create: ["Create account", "ගිණුම සාදන්න", "கணக்கை உருவாக்குக"],
  signOut: ["Sign out", "ඉවත් වන්න", "வெளியேறுக"],
  overview: ["Overview", "සාරාංශය", "கண்ணோட்டம்"],
  profile: ["Profile", "පැතිකඩ", "சுயவிவரம்"],
  application: ["Application & agreement", "අයදුම්පත සහ ගිවිසුම", "விண்ணப்பம் மற்றும் ஒப்பந்தம்"],
  products: ["My products", "මගේ නිෂ්පාදන", "எனது தயாரிப்புகள்"],
  stockSales: ["Stock & sales", "තොගය සහ විකුණුම්", "இருப்பு மற்றும் விற்பனை"],
  earnings: ["Earnings & statements", "ඉපැයීම් සහ ප්‍රකාශන", "வருவாய் மற்றும் அறிக்கைகள்"],
  messages: ["Messages", "පණිවිඩ", "செய்திகள்"],
  save: ["Save", "සුරකින්න", "சேமி"],
  saved: ["Saved.", "සුරකින ලදී.", "சேமிக்கப்பட்டது."],
  status: ["Account status", "ගිණුමේ තත්ත්වය", "கணக்கு நிலை"],
  pending: ["Waiting for approval", "අනුමැතිය සඳහා රැඳී සිටී", "ஒப்புதலுக்காக காத்திருக்கிறது"],
  approved: ["Approved", "අනුමතයි", "அங்கீகரிக்கப்பட்டது"],
  suspended: [
    "Suspended — please contact us",
    "අත්හිටුවා ඇත — කරුණාකර අප අමතන්න",
    "இடைநிறுத்தப்பட்டது — எங்களைத் தொடர்பு கொள்ளவும்",
  ],
  uploadDoc: [
    "Upload an identity or business document (PDF or photo, under 4 MB)",
    "හැඳුනුම් හෝ ව්‍යාපාර ලේඛනයක් උඩුගත කරන්න (PDF හෝ ඡායාරූප, 4 MB ට අඩු)",
    "அடையாள அல்லது வணிக ஆவணத்தைப் பதிவேற்றுக (PDF அல்லது படம், 4 MB க்கும் குறைவாக)",
  ],
  docKind: ["Document type", "ලේඛන වර්ගය", "ஆவண வகை"],
  sendApplication: [
    "Send application for review",
    "සමාලෝචනය සඳහා අයදුම්පත යවන්න",
    "மதிப்பாய்வுக்காக விண்ணப்பத்தை அனுப்புக",
  ],
  agreement: ["Agreement", "ගිවිසුම", "ஒப்பந்தம்"],
  accept: ["I accept this agreement", "මම මෙම ගිවිසුම පිළිගනිමි", "இந்த ஒப்பந்தத்தை ஏற்கிறேன்"],
  accepted: ["Accepted", "පිළිගත්තා", "ஏற்கப்பட்டது"],
  newProduct: [
    "Submit a new product",
    "නව නිෂ්පාදනයක් ඉදිරිපත් කරන්න",
    "புதிய தயாரிப்பைச் சமர்ப்பிக்க",
  ],
  productName: ["Product name", "නිෂ්පාදනයේ නම", "தயாரிப்பின் பெயர்"],
  description: ["Description", "විස්තරය", "விளக்கம்"],
  collection: ["Collection", "එකතුව", "தொகுப்பு"],
  materials: [
    "Materials (comma separated)",
    "ද්‍රව්‍ය (කොමා මගින් වෙන් කරන්න)",
    "பொருட்கள் (காற்புள்ளியால் பிரிக்கவும்)",
  ],
  size: ["Size", "ප්‍රමාණය", "அளவு"],
  yourPrice: ["Your price per piece", "එක් කැබැල්ලක ඔබගේ මිල", "ஒரு துண்டுக்கான உங்கள் விலை"],
  quantity: ["How many can you supply?", "ඔබට සැපයිය හැකි ප්‍රමාණය?", "எத்தனை வழங்க முடியும்?"],
  submit: ["Submit for review", "සමාලෝචනයට යවන්න", "மதிப்பாய்வுக்கு அனுப்புக"],
  addPhoto: ["Add photo", "ඡායාරූපය එක් කරන්න", "புகைப்படம் சேர்க்க"],
  agreedPrice: ["Agreed price", "එකඟ වූ මිල", "ஒப்புக்கொண்ட விலை"],
  inStock: ["In Glasgow stock", "ග්ලාස්ගෝ තොගයේ", "கிளாஸ்கோ இருப்பில்"],
  sold: ["Sold", "විකුණා ඇත", "விற்கப்பட்டது"],
  reserved: ["Reserved", "වෙන් කර ඇත", "ஒதுக்கப்பட்டது"],
  shipments: ["Shipments", "නැව්ගත කිරීම්", "அனுப்புகைகள்"],
  month: ["Month", "මාසය", "மாதம்"],
  earned: ["Earned", "ඉපැයූ", "சம்பாதித்தது"],
  settlements: ["Settlements", "පියවීම්", "தீர்வுகள்"],
  paid: ["Paid", "ගෙවා ඇත", "செலுத்தப்பட்டது"],
  // Pending native-speaker review.
  payments: ["Payments received (LKR)", "ලැබුණු ගෙවීම් (රු.)", "பெறப்பட்ட கொடுப்பனவுகள் (ரூ.)"],
  paidOn: ["Date", "දිනය", "தேதி"],
  amount: ["Amount", "මුදල", "தொகை"],
  reference: ["Reference", "යොමුව", "குறிப்பு"],
  nothingYet: ["Nothing yet.", "තවම කිසිවක් නැත.", "இன்னும் எதுவும் இல்லை."],
  send: ["Send", "යවන්න", "அனுப்புக"],
  you: ["You", "ඔබ", "நீங்கள்"],
  team: ["House of Serendip", "House of Serendip", "House of Serendip"],
  notifications: ["Notifications", "දැනුම්දීම්", "அறிவிப்புகள்"],
  review: [
    "Sinhala and Tamil wording is being reviewed by native speakers.",
    "සිංහල සහ දෙමළ වචන මව් භාෂා කථිකයන් විසින් සමාලෝචනය කරමින් පවතී.",
    "சிங்களம் மற்றும் தமிழ் சொற்கள் தாய்மொழி நிபுணர்களால் சரிபார்க்கப்படுகின்றன.",
  ],
  privacy: [
    "You only ever see your own records. Customer details and House of Serendip's internal costs and margins are never shown here.",
    "ඔබට පෙනෙන්නේ ඔබගේම වාර්තා පමණි. පාරිභෝගික විස්තර සහ House of Serendip හි අභ්‍යන්තර පිරිවැය සහ ලාභ මෙහි කිසි විටෙක නොපෙන්වයි.",
    "நீங்கள் உங்கள் சொந்த பதிவுகளை மட்டுமே பார்க்கிறீர்கள். வாடிக்கையாளர் விவரங்களும் House of Serendip இன் உள் செலவுகளும் இலாப விகிதங்களும் இங்கு ஒருபோதும் காட்டப்படாது.",
  ],
} as const;

export type SupplierWord = keyof typeof W;
const index: Record<ArtisanLocale, 0 | 1 | 2> = { en: 0, si: 1, ta: 2 };
export const supplierText = (lang: ArtisanLocale) => (key: SupplierWord) => W[key][index[lang]];

const STATUS: Record<string, [string, string, string]> = {
  draft: ["Draft", "කෙටුම්පත", "வரைவு"],
  submitted: ["Submitted", "ඉදිරිපත් කළා", "சமர்ப்பிக்கப்பட்டது"],
  "under-review": ["Under review", "සමාලෝචනය වෙමින්", "மதிப்பாய்வில்"],
  "additional-information": [
    "More information needed",
    "තවත් තොරතුරු අවශ්‍යයි",
    "கூடுதல் தகவல் தேவை",
  ],
  "changes-requested": ["Changes requested", "වෙනස්කම් ඉල්ලා ඇත", "மாற்றங்கள் கோரப்பட்டுள்ளன"],
  approved: ["Approved", "අනුමතයි", "அங்கீகரிக்கப்பட்டது"],
  rejected: ["Not accepted", "පිළිගත්තේ නැත", "ஏற்கப்படவில்லை"],
  published: ["On sale", "විකිණීමට ඇත", "விற்பனையில்"],
  unpublished: ["Not on sale", "විකිණීමට නැත", "விற்பனையில் இல்லை"],
  archived: ["Archived", "ලේඛනාගාරගත", "காப்பகப்படுத்தப்பட்டது"],
  pending: ["Pending", "රැඳී ඇත", "நிலுவையில்"],
  verified: ["Verified", "තහවුරු කළා", "சரிபார்க்கப்பட்டது"],
  suspended: ["Suspended", "අත්හිටුවා ඇත", "இடைநிறுத்தப்பட்டது"],
  // Settlement statuses. Pending native-speaker review.
  review: ["Being checked", "පරීක්ෂා කරමින්", "சரிபார்க்கப்படுகிறது"],
  "approved-demo": ["Approved (demo)", "අනුමතයි (නිදර්ශන)", "அங்கீகரிக்கப்பட்டது (மாதிரி)"],
  paid: ["Paid", "ගෙවා ඇත", "செலுத்தப்பட்டது"],
  // Pending native-speaker review.
  remitted: [
    "Being paid through our Sri Lanka partner",
    "අපගේ ශ්‍රී ලංකා හවුල්කරු හරහා ගෙවමින් පවතී",
    "எங்கள் இலங்கை கூட்டாளர் மூலம் செலுத்தப்படுகிறது",
  ],
};
export const statusText = (lang: ArtisanLocale, s: string) => STATUS[s]?.[index[lang]] ?? s;

const NOTES: Record<string, [string, string, string]> = {
  "application.approved": [
    "Your supplier account has been approved.",
    "ඔබගේ සැපයුම්කරු ගිණුම අනුමත කර ඇත.",
    "உங்கள் வழங்குநர் கணக்கு அங்கீகரிக்கப்பட்டது.",
  ],
  "application.rejected": [
    "Your application was not accepted. See messages for details.",
    "ඔබගේ අයදුම්පත පිළිගත්තේ නැත. විස්තර සඳහා පණිවිඩ බලන්න.",
    "உங்கள் விண்ணப்பம் ஏற்கப்படவில்லை. விவரங்களுக்கு செய்திகளைப் பார்க்கவும்.",
  ],
  "application.more_information": [
    "We need more information about your application.",
    "ඔබගේ අයදුම්පත ගැන අපට තවත් තොරතුරු අවශ්‍යයි.",
    "உங்கள் விண்ணப்பம் பற்றி மேலும் தகவல் தேவை.",
  ],
  "account.suspended": [
    "Your account has been suspended.",
    "ඔබගේ ගිණුම අත්හිටුවා ඇත.",
    "உங்கள் கணக்கு இடைநிறுத்தப்பட்டது.",
  ],
  "account.reinstated": [
    "Your account is active again.",
    "ඔබගේ ගිණුම නැවත සක්‍රියයි.",
    "உங்கள் கணக்கு மீண்டும் செயலில் உள்ளது.",
  ],
  "agreement.ready": [
    "A new agreement is ready for you to read and accept.",
    "ඔබට කියවා පිළිගැනීමට නව ගිවිසුමක් සූදානම්.",
    "நீங்கள் படித்து ஏற்க புதிய ஒப்பந்தம் தயாராக உள்ளது.",
  ],
  "submission.approved": [
    "A product was approved and its price agreed.",
    "නිෂ්පාදනයක් අනුමත කර මිල එකඟ විය.",
    "ஒரு தயாரிப்பு அங்கீகரிக்கப்பட்டு விலை ஒப்புக்கொள்ளப்பட்டது.",
  ],
  "submission.rejected": [
    "A product submission was not accepted.",
    "නිෂ්පාදන ඉදිරිපත් කිරීමක් පිළිගත්තේ නැත.",
    "ஒரு தயாரிப்பு சமர்ப்பிப்பு ஏற்கப்படவில்லை.",
  ],
  "submission.changes-requested": [
    "Changes were requested for one of your products.",
    "ඔබගේ නිෂ්පාදනයකට වෙනස්කම් ඉල්ලා ඇත.",
    "உங்கள் தயாரிப்புகளில் ஒன்றுக்கு மாற்றங்கள் கோரப்பட்டுள்ளன.",
  ],
  "settlement.approved": [
    "A settlement statement has been approved.",
    "පියවීම් ප්‍රකාශයක් අනුමත කර ඇත.",
    "ஒரு தீர்வு அறிக்கை அங்கீகரிக்கப்பட்டது.",
  ],
  "settlement.paid": [
    "A settlement payment has been recorded.",
    "පියවීම් ගෙවීමක් සටහන් කර ඇත.",
    "ஒரு தீர்வுப் பணம் பதிவு செய்யப்பட்டது.",
  ],
  "shipment.collection": [
    "A new shipment to the UK is being prepared. Please have your approved products ready by the collection date.",
    "එක්සත් රාජධානියට නව නැව්ගත කිරීමක් සූදානම් වෙමින් පවතී. එකතු කරන දිනයට පෙර ඔබගේ අනුමත නිෂ්පාදන සූදානම් කරන්න.",
    "ஐக்கிய இராச்சியத்துக்கான புதிய ஏற்றுமதி தயாராகிறது. சேகரிப்புத் தேதிக்குள் உங்கள் அங்கீகரிக்கப்பட்ட தயாரிப்புகளைத் தயார் செய்யுங்கள்.",
  ],
  "goods.received": [
    "Your goods were received at the Sri Lanka collection centre. Ask for your goods received note.",
    "ඔබේ භාණ්ඩ ශ්‍රී ලංකා එකතු කිරීමේ මධ්‍යස්ථානයට ලැබුණි. භාණ්ඩ ලැබීම් සටහන ඉල්ලන්න.",
    "உங்கள் பொருட்கள் இலங்கை சேகரிப்பு மையத்தில் பெறப்பட்டன. பொருள் பெறுதல் குறிப்பைக் கேளுங்கள்.",
  ],
  "shipment.dispatched": [
    "A shipment containing your goods has left Sri Lanka for the UK.",
    "ඔබේ භාණ්ඩ ඇතුළත් තොගය ශ්‍රී ලංකාවෙන් එක්සත් රාජධානියට පිටත් විය.",
    "உங்கள் பொருட்கள் அடங்கிய சரக்கு இலங்கையிலிருந்து ஐக்கிய இராச்சியத்துக்குப் புறப்பட்டது.",
  ],
  "shipment.received-uk": [
    "Your goods have arrived at the UK warehouse and are being checked.",
    "ඔබේ භාණ්ඩ එක්සත් රාජධානියේ ගබඩාවට පැමිණ ඇති අතර ඒවා පරීක්ෂා කෙරේ.",
    "உங்கள் பொருட்கள் ஐக்கிய இராச்சியக் களஞ்சியத்தை அடைந்துள்ளன, அவை சரிபார்க்கப்படுகின்றன.",
  ],
  "account.password-changed": [
    "Your password was changed. If this was not you, contact House of Serendip straight away.",
    "ඔබේ මුරපදය වෙනස් කරන ලදී. මෙය ඔබ නොකළේ නම්, වහාම House of Serendip අමතන්න.",
    "உங்கள் கடவுச்சொல் மாற்றப்பட்டது. இது நீங்கள் இல்லையென்றால், உடனே House of Serendip ஐத் தொடர்புகொள்ளுங்கள்.",
  ],
  "message.new": [
    "You have a new message.",
    "ඔබට නව පණිවිඩයක් ඇත.",
    "உங்களுக்கு புதிய செய்தி உள்ளது.",
  ],
};
export const noteText = (lang: ArtisanLocale, key: string) => NOTES[key]?.[index[lang]] ?? key;
