import { LandingHeader } from "@/components/landing/landing-header";
import { LandingSplash } from "@/components/landing/landing-splash";
import { SmoothScroll } from "@/components/landing/smooth-scroll";
import { SiteFooter } from "@/components/shell/site-footer";

/** Area Landing: editorial chrome for `/` only. Workspaces use the AppShell. */
export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="landing">
      <SmoothScroll />
      <LandingSplash />
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>
      <LandingHeader />
      <main id="main-content" tabIndex={-1}>
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
