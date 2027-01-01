import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { useLanguage } from '@/contexts/LanguageContext';
import { getLandingCopy } from './copy';

export const FAQSection = () => {
  const { language } = useLanguage();
  const copy = getLandingCopy(language);

  return (
    <section id="faq" className="scroll-mt-24 bg-muted/40 py-16">
      <div className="container mx-auto grid gap-8 px-4 sm:px-6 md:grid-cols-[2fr_3fr] md:gap-16 lg:px-8">
        <h2 className="text-3xl font-bold text-foreground md:text-4xl">{copy.faq}</h2>
        <Accordion type="single" collapsible defaultValue="0">
          {copy.faqItems.map(([question, answer], index) => (
            <AccordionItem key={question} value={String(index)}>
              <AccordionTrigger className="text-left text-base text-foreground">{question}</AccordionTrigger>
              <AccordionContent className="text-base leading-7 text-muted-foreground">{answer}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </section>
  );
};
