import { CTASection } from '@/components/landing/CTASection';
import { DataSection } from '@/components/landing/DataSection';
import { FAQSection } from '@/components/landing/FAQSection';
import { HeroSection } from '@/components/landing/HeroSection';
import { PractiseSection } from '@/components/landing/PractiseSection';
import { PricingSection } from '@/components/landing/PricingSection';
import { ReviewSection } from '@/components/landing/ReviewSection';
import { RolesSection } from '@/components/landing/RolesSection';
import { Footer } from '@/components/layout/Footer';
import { Navbar } from '@/components/layout/Navbar';

const Index = () => (
  <div className="min-h-screen bg-background">
    <Navbar />
    <main>
      <HeroSection />
      <ReviewSection />
      <RolesSection />
      <PractiseSection />
      <DataSection />
      <PricingSection />
      <FAQSection />
      <CTASection />
    </main>
    <Footer />
  </div>
);

export default Index;
