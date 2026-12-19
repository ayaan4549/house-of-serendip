export const artisanLocales = ["en", "si", "ta"] as const;
export type ArtisanLocale = (typeof artisanLocales)[number];
export const artisanCopy = {
  en: {
    name: "English",
    title: "Artisan portal",
    intro: "A dedicated space for Sri Lankan makers.",
    status: "Preview only. Registration and sign-in are not open. No personal data is collected.",
    sections: [
      "Product proposals",
      "Inventory & consignments",
      "Shipment tracking",
      "Sales reporting",
      "Monthly settlements",
      "Notifications & support",
    ],
    back: "Explore artisan stories",
  },
  si: {
    name: "සිංහල",
    title: "ශිල්පීන්ගේ ද්වාරය",
    intro: "ශ්‍රී ලාංකික ශිල්පීන් සඳහා වෙන් වූ අවකාශයක්.",
    status: "පෙරදසුන පමණි. ලියාපදිංචිය සහ පිවිසීම තවම විවෘත නැත. පුද්ගලික දත්ත රැස් නොකෙරේ.",
    sections: [
      "නිෂ්පාදන යෝජනා",
      "තොග සහ භාරදුන් භාණ්ඩ",
      "නැව්ගත කිරීම් ලුහුබැඳීම",
      "විකුණුම් වාර්තා",
      "මාසික පියවීම්",
      "දැනුම්දීම් සහ සහාය",
    ],
    back: "ශිල්පීන්ගේ කතා බලන්න",
  },
  ta: {
    name: "தமிழ்",
    title: "கைவினைஞர் தளம்",
    intro: "இலங்கை கைவினைஞர்களுக்கான தனிப்பட்ட இடம்.",
    status:
      "முன்னோட்டம் மட்டும். பதிவு மற்றும் உள்நுழைவு இன்னும் திறக்கப்படவில்லை. தனிப்பட்ட தரவு சேகரிக்கப்படாது.",
    sections: [
      "தயாரிப்பு முன்மொழிவுகள்",
      "சரக்கு மற்றும் ஒப்படைப்புகள்",
      "அனுப்புகை கண்காணிப்பு",
      "விற்பனை அறிக்கைகள்",
      "மாதாந்திர தீர்வுகள்",
      "அறிவிப்புகள் மற்றும் ஆதரவு",
    ],
    back: "கைவினைஞர் கதைகளைப் பாருங்கள்",
  },
} satisfies Record<
  ArtisanLocale,
  { name: string; title: string; intro: string; status: string; sections: string[]; back: string }
>;
