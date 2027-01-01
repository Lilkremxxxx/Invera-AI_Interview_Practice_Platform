import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { useLanguage } from '@/contexts/LanguageContext';
import { getLandingCopy } from './copy';

export const FAQSection = () => {
  const { language } = useLanguage();
  const copy = getLandingCopy(language);

  return (
    <section id="faq" className="scroll-mt-16 py-16 lg:py-24">
      <div className="container mx-auto grid gap-8 px-4 sm:px-6 md:grid-cols-[2fr_3fr] md:gap-16 lg:px-8">
        <h2 className="font-display text-4xl font-extrabold tracking-tight text-foreground [font-stretch:112%] lg:text-5xl">{copy.faq}</h2>
        <Accordion type="single" collapsible defaultValue="0">
          {copy.faqItems.map(([question, answer], index) => (
            <AccordionItem key={question} value={String(index)}>
              <AccordionTrigger className="py-5 text-left font-display text-lg font-semibold text-foreground">{question}</AccordionTrigger>
              <AccordionContent className="text-base leading-7 text-muted-foreground">{answer}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </section>
  );
};
