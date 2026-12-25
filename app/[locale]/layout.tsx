import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import LanguageContextProvider from "@/context/general/LanguageContext";
import ThemeContextProvider from "@/context/general/ThemeContext";
import PaletteContextProvider from "@/context/general/PaletteContext";
import { SavedAyahsProvider } from "@/context/features/SavedAyahsContext";
import { SavedTafsirProvider } from "@/context/features/SavedTafsirContext";
import { KhatmatProvider } from "@/context/features/KhatmatContext";
import { FavoriteSurahsProvider } from "@/context/favourites/FavoriteSurahsContext";
import { FavoriteHadithsProvider } from "@/context/favourites/FavoriteHadithsContext";
import { FavoriteAzkarProvider } from "@/context/favourites/FavoriteAzkarContext";
import { ZekrCounterProvider } from "@/context/features/ZekrCounterContext";
import PrayerAzkarReset from "@/components/azkar/PrayerAzkarReset";
import TasbeehContextProvider from "@/context/features/TasbeehContext";
import { ThemeScript } from "@/utils/themeScript";
import PageLayout from "@/components/layout/pageLayout";
import { QuranAudioProvider } from "@/context/features/QuranAudioContext";
import { ListenAudioProvider } from "@/context/features/ListenAudioContext";
import { AudioSessionProvider } from "@/context/audio/AudioSessionContext";
import { RadioProvider } from "@/context/features/RadioContext";
import { Analytics } from "@vercel/analytics/next";
import { ServiceWorkerRegister } from "@/components/pwa/ServiceWorkerRegister";
import { WebsiteJsonLd } from "@/components/seo/JsonLd";
import { createMetadata } from "@/lib/seo";
import { amiriQuran, kufam } from "@/lib/fonts";
import { isLocale, localeDirection, locales, type Locale } from "@/lib/i18n";
import ThemeLoadingOverlay from "@/components/layout/ThemeLoadingOverlay";
import { ThemeColorSync } from "@/components/general/ThemeColorSync";
import { UserProfileProvider } from "@/context/general/UserProfileContext";
import ProfileNamePrompt from "@/components/profile/ProfileNamePrompt";
import { OfflineProvider } from "@/context/features/OfflineContext";
import { OfflineAudioProvider } from "@/context/features/OfflineAudioContext";
import { quranSurahNamesFontFaceCss } from "@/lib/quranLayout/config";
import "../globals.css";

type LocaleLayoutProps = {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
};

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};

  return createMetadata({ locale, root: true });
}

export default async function LocaleLayout({ children, params }: LocaleLayoutProps) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const language: Locale = locale;
  const direction = localeDirection(language);

  return (
    <html
      lang={language}
      dir={direction}
      className={`${kufam.variable} ${amiriQuran.variable}`}
      suppressHydrationWarning
    >
      <head>
        <ThemeScript />
        <style>{quranSurahNamesFontFaceCss()}</style>
      </head>
      <body className={`font bg-background dark:bg-background`}>
        <WebsiteJsonLd locale={language} />
        <LanguageContextProvider initialLocale={language}>
          <OfflineProvider>
            <OfflineAudioProvider>
              <UserProfileProvider>
                <ThemeLoadingOverlay />
                <ThemeContextProvider>
                  <PaletteContextProvider>
                    <ThemeColorSync />
                    <AudioSessionProvider>
                      <QuranAudioProvider>
                        <ListenAudioProvider>
                          <RadioProvider>
                            <SavedAyahsProvider>
                              <FavoriteSurahsProvider>
                                <FavoriteHadithsProvider>
                                  <FavoriteAzkarProvider>
                                    <ZekrCounterProvider>
                                      <PrayerAzkarReset />
                                      <TasbeehContextProvider>
                                        <KhatmatProvider>
                                          <SavedTafsirProvider>
                                            <PageLayout>{children}</PageLayout>
                                            <ProfileNamePrompt />
                                          </SavedTafsirProvider>
                                        </KhatmatProvider>
                                      </TasbeehContextProvider>
                                    </ZekrCounterProvider>
                                  </FavoriteAzkarProvider>
                                </FavoriteHadithsProvider>
                              </FavoriteSurahsProvider>
                            </SavedAyahsProvider>
                          </RadioProvider>
                        </ListenAudioProvider>
                      </QuranAudioProvider>
                    </AudioSessionProvider>
                  </PaletteContextProvider>
                </ThemeContextProvider>
              </UserProfileProvider>
            </OfflineAudioProvider>
          </OfflineProvider>
        </LanguageContextProvider>
        <ServiceWorkerRegister />
        <Analytics />
      </body>
    </html>
  );
}
