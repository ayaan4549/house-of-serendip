import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { artisanRedeemCode } from "@/server/api";

const T = {
  title: ["Set your password", "ඔබගේ මුරපදය සකසන්න", "உங்கள் கடவுச்சொல்லை அமைக்கவும்"],
  intro: [
    "Use the code you were given by House of Serendip (activation or recovery code). Only you should know your password.",
    "House of Serendip විසින් ඔබට දුන් කේතය භාවිතා කරන්න. ඔබගේ මුරපදය ඔබ පමණක් දැනගත යුතුය.",
    "House of Serendip உங்களுக்கு வழங்கிய குறியீட்டைப் பயன்படுத்துங்கள். உங்கள் கடவுச்சொல் உங்களுக்கு மட்டுமே தெரிய வேண்டும்.",
  ],
  nic: ["NIC number", "ජාතික හැඳුනුම්පත් අංකය", "தேசிய அடையாள அட்டை எண்"],
  code: ["Code", "කේතය", "குறியீடு"],
  password: [
    "New password (at least 10 characters)",
    "නව මුරපදය (අවම අක්ෂර 10)",
    "புதிய கடவுச்சொல் (குறைந்தது 10 எழுத்துகள்)",
  ],
  again: ["Type it again", "නැවත ටයිප් කරන්න", "மீண்டும் தட்டச்சு செய்யவும்"],
  submit: ["Set password", "මුරපදය සකසන්න", "கடவுச்சொல்லை அமை"],
  mismatch: [
    "The two passwords do not match.",
    "මුරපද දෙක නොගැළපේ.",
    "இரண்டு கடவுச்சொற்களும் பொருந்தவில்லை.",
  ],
  done: [
    "Your password is set. Below are your recovery codes: print them or write them down and keep them safe. Each code works once if you forget your password.",
    "ඔබගේ මුරපදය සකසා ඇත. පහත ඇත්තේ ඔබගේ ප්‍රතිසාධන කේතයි: ඒවා මුද්‍රණය කර හෝ ලියා ආරක්ෂිතව තබා ගන්න. මුරපදය අමතක වුවහොත් සෑම කේතයක්ම එක් වරක් ක්‍රියා කරයි.",
    "உங்கள் கடவுச்சொல் அமைக்கப்பட்டது. கீழே உங்கள் மீட்புக் குறியீடுகள் உள்ளன: அவற்றை அச்சிட்டு அல்லது எழுதி பாதுகாப்பாக வைத்திருங்கள். கடவுச்சொல்லை மறந்தால் ஒவ்வொரு குறியீடும் ஒரு முறை வேலை செய்யும்.",
  ],
  print: ["Print recovery codes", "ප්‍රතිසාධන කේත මුද්‍රණය කරන්න", "மீட்புக் குறியீடுகளை அச்சிடு"],
  signIn: ["Sign in", "පුරනය වන්න", "உள்நுழை"],
} as const;
type Lang = "en" | "si" | "ta";
const IDX = { en: 0, si: 1, ta: 2 } as const;

export const Route = createFileRoute("/artisan-activate")({
  validateSearch: (s: Record<string, unknown>) => ({
    lang: (["en", "si", "ta"].includes(String(s["lang"])) ? s["lang"] : "si") as Lang,
  }),
  head: () => ({
    meta: [
      { title: "Set your password | House of Serendip" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Activate,
});

function Activate() {
  const { lang } = Route.useSearch();
  const t = (k: keyof typeof T) => T[k][IDX[lang]];
  const [codes, setCodes] = useState<string[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const g = (k: string) => String(f.get(k) ?? "");
    if (g("password") !== g("again")) return setError(t("mismatch"));
    setBusy(true);
    setError(null);
    try {
      setCodes(
        (await artisanRedeemCode({
          data: { nic: g("nic"), code: g("code"), password: g("password") },
        })) as string[],
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error");
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="mx-auto max-w-md px-5 py-10 text-lg">
      <div className="flex gap-2 text-sm print:hidden">
        {(["si", "ta", "en"] as Lang[]).map((l) => (
          <Link
            key={l}
            to="/artisan-activate"
            search={{ lang: l }}
            className={l === lang ? "font-bold underline" : "underline"}
          >
            {l === "si" ? "සිංහල" : l === "ta" ? "தமிழ்" : "English"}
          </Link>
        ))}
      </div>
      <h1 className="mt-4 font-serif text-3xl">{t("title")}</h1>
      {codes ? (
        <section className="mt-4">
          <p>{t("done")}</p>
          <ol className="mt-4 grid grid-cols-2 gap-2 font-mono text-xl">
            {codes.map((c) => (
              <li key={c} className="rounded border p-2 text-center">
                {c}
              </li>
            ))}
          </ol>
          <div className="mt-4 flex gap-3 print:hidden">
            <Button size="lg" onClick={() => window.print()}>
              {t("print")}
            </Button>
            <a href="/artisan" className="self-center underline">
              {t("signIn")}
            </a>
          </div>
        </section>
      ) : (
        <form onSubmit={submit} className="mt-4 space-y-4">
          <p className="text-base text-muted-foreground">{t("intro")}</p>
          <div>
            <Label htmlFor="nic">{t("nic")}</Label>
            <Input
              id="nic"
              name="nic"
              inputMode="text"
              autoComplete="username"
              required
              className="h-12 text-lg"
            />
          </div>
          <div>
            <Label htmlFor="code">{t("code")}</Label>
            <Input
              id="code"
              name="code"
              required
              className="h-12 font-mono text-lg uppercase"
              autoComplete="one-time-code"
            />
          </div>
          <div>
            <Label htmlFor="pw">{t("password")}</Label>
            <Input
              id="pw"
              name="password"
              type="password"
              minLength={10}
              required
              className="h-12 text-lg"
              autoComplete="new-password"
            />
          </div>
          <div>
            <Label htmlFor="pw2">{t("again")}</Label>
            <Input
              id="pw2"
              name="again"
              type="password"
              minLength={10}
              required
              className="h-12 text-lg"
              autoComplete="new-password"
            />
          </div>
          {error && (
            <p role="alert" className="text-base text-destructive">
              {error}
            </p>
          )}
          <Button type="submit" size="lg" className="h-14 w-full text-lg" disabled={busy}>
            {t("submit")}
          </Button>
        </form>
      )}
    </main>
  );
}
