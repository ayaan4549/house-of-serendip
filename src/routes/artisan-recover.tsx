import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { artisanStartRecovery } from "@/server/api";

const T = {
  title: ["Forgot your password?", "මුරපදය අමතකද?", "கடவுச்சொல்லை மறந்துவிட்டீர்களா?"],
  intro: [
    "Enter your NIC number and date of birth. These start recovery but never change your password by themselves.",
    "ඔබගේ හැඳුනුම්පත් අංකය සහ උපන් දිනය ඇතුළත් කරන්න. මේවායින් ප්‍රතිසාධනය ආරම්භ වේ, නමුත් ඒවා පමණක් ඔබගේ මුරපදය වෙනස් නොකරයි.",
    "உங்கள் அடையாள அட்டை எண்ணையும் பிறந்த திகதியையும் உள்ளிடவும். இவை மீட்பைத் தொடங்கும், ஆனால் அவை மட்டும் உங்கள் கடவுச்சொல்லை மாற்றாது.",
  ],
  nic: ["NIC number", "ජාතික හැඳුනුම්පත් අංකය", "தேசிய அடையாள அட்டை எண்"],
  dob: ["Date of birth", "උපන් දිනය", "பிறந்த திகதி"],
  submit: ["Continue", "ඉදිරියට", "தொடர்க"],
  next: [
    "Thank you. What to do next:\n\n1. If you have a confirmed email address, we have sent a reset link to it.\n2. If you have a printed recovery code, use it on the “Set your password” page.\n3. Otherwise, contact our Sri Lanka team. They will check your NIC in person and, after a second person approves, give you a one-time code.",
    "ස්තූතියි. ඊළඟට කළ යුතු දේ:\n\n1. ඔබට තහවුරු කළ විද්‍යුත් තැපැල් ලිපිනයක් ඇත්නම්, අපි එයට යළි සැකසීමේ සබැඳියක් යවා ඇත.\n2. ඔබට මුද්‍රිත ප්‍රතිසාධන කේතයක් ඇත්නම්, “ඔබගේ මුරපදය සකසන්න” පිටුවේ එය භාවිතා කරන්න.\n3. එසේ නොමැති නම්, අපගේ ශ්‍රී ලංකා කණ්ඩායම අමතන්න. ඔවුන් ඔබගේ හැඳුනුම්පත පුද්ගලිකව පරීක්ෂා කර, දෙවන පුද්ගලයෙකු අනුමත කළ පසු, එක් වරක් භාවිතා කළ හැකි කේතයක් ලබා දෙනු ඇත.",
    "நன்றி. அடுத்து செய்ய வேண்டியவை:\n\n1. உறுதிப்படுத்தப்பட்ட மின்னஞ்சல் முகவரி இருந்தால், அதற்கு மீட்டமைப்பு இணைப்பை அனுப்பியுள்ளோம்.\n2. அச்சிடப்பட்ட மீட்புக் குறியீடு இருந்தால், “உங்கள் கடவுச்சொல்லை அமைக்கவும்” பக்கத்தில் அதைப் பயன்படுத்துங்கள்.\n3. இல்லையெனில், எங்கள் இலங்கைக் குழுவைத் தொடர்பு கொள்ளுங்கள். அவர்கள் உங்கள் அடையாள அட்டையை நேரில் சரிபார்த்து, இரண்டாவது நபர் அங்கீகரித்த பின், ஒரு முறை பயன்படுத்தக்கூடிய குறியீட்டை வழங்குவார்கள்.",
  ],
  useCode: ["I have a code", "මට කේතයක් ඇත", "என்னிடம் குறியீடு உள்ளது"],
} as const;
type Lang = "en" | "si" | "ta";
const IDX = { en: 0, si: 1, ta: 2 } as const;

export const Route = createFileRoute("/artisan-recover")({
  validateSearch: (s: Record<string, unknown>) => ({
    lang: (["en", "si", "ta"].includes(String(s["lang"])) ? s["lang"] : "si") as Lang,
  }),
  head: () => ({
    meta: [
      { title: "Account recovery | House of Serendip" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Recover,
});

function Recover() {
  const { lang } = Route.useSearch();
  const t = (k: keyof typeof T) => T[k][IDX[lang]];
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    try {
      await artisanStartRecovery({
        data: { nic: String(f.get("nic") ?? ""), dob: String(f.get("dob") ?? "") },
      });
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error");
    }
  }
  return (
    <main className="mx-auto max-w-md px-5 py-10 text-lg">
      <div className="flex gap-2 text-sm">
        {(["si", "ta", "en"] as Lang[]).map((l) => (
          <Link
            key={l}
            to="/artisan-recover"
            search={{ lang: l }}
            className={l === lang ? "font-bold underline" : "underline"}
          >
            {l === "si" ? "සිංහල" : l === "ta" ? "தமிழ்" : "English"}
          </Link>
        ))}
      </div>
      <h1 className="mt-4 font-serif text-3xl">{t("title")}</h1>
      {done ? (
        <p className="mt-4 whitespace-pre-line">{t("next")}</p>
      ) : (
        <form onSubmit={submit} className="mt-4 space-y-4">
          <p className="text-base text-muted-foreground">{t("intro")}</p>
          <div>
            <Label htmlFor="nic">{t("nic")}</Label>
            <Input id="nic" name="nic" required className="h-12 text-lg" autoComplete="username" />
          </div>
          <div>
            <Label htmlFor="dob">{t("dob")}</Label>
            <Input id="dob" name="dob" type="date" required className="h-12 text-lg" />
          </div>
          {error && (
            <p role="alert" className="text-base text-destructive">
              {error}
            </p>
          )}
          <Button type="submit" size="lg" className="h-14 w-full text-lg">
            {t("submit")}
          </Button>
        </form>
      )}
      <Link to="/artisan-activate" search={{ lang }} className="mt-6 block text-center underline">
        {t("useCode")}
      </Link>
    </main>
  );
}
