import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { isActiveSalesCountry } from "@/lib/active-sales-policy";
import { ArrowUpRight, Check, ChevronDown, Globe2 } from "lucide-react";
import { LOCALES, t } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import { useCatalog } from "@/lib/use-catalog";
import { simulatorQuote } from "@/lib/simulator-quote";
import { internationalShoppingCopy } from "@/lib/international-shopping-copy";
import { checkoutEnhancementsCopy } from "@/lib/checkout-enhancements-copy";
import { countryImportNotice } from "@/lib/country-import-policy";
import { specialOrderCopy, specialOrderContactHref } from "@/lib/special-order-copy";
import { internationalOrderPolicy } from "@/lib/international-order-policy";
import { JAPAN_SPECIAL_PRICE_JPY, JAPAN_STANDARD_PRICE_JPY } from "@/lib/order-money";

/** The same catalog, selected order tier and quote calculator used by checkout. */
export function PurchaseGuide() {
  const locale = useStore((s) => s.locale);
  const setLocale = useStore((s) => s.setLocale);
  const country = useStore((s) => s.shippingCountry);
  const setCountry = useStore((s) => s.setShippingCountry);
  // Each home visit starts at the standard tier, independently of a saved draft.
  // Country/language changes on this page retain the customer's current choice.
  const [specialOrder, setSpecialOrder] = useState(false);
  const setDraftSpecialOrder = useStore((s) => s.setDraftSpecialOrder);
  useEffect(() => {
    setDraftSpecialOrder(false);
    const onPageShow = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      setSpecialOrder(false);
      setDraftSpecialOrder(false);
    };
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, [setDraftSpecialOrder]);
  const { catalog } = useCatalog();
  const copy = internationalShoppingCopy(locale);
  const guidance = checkoutEnhancementsCopy(locale);
  const orderPolicy = internationalOrderPolicy(locale);
  const product = catalog.products.find((p) => p.id === "drone-custom");
  const quote = simulatorQuote({ product, specialOrder, country, shipping: catalog.shipping, locale });
  const domestic = country === "KR";
  const specialCopy = specialOrderCopy(locale, country);
  const specialExtra = domestic ? "+₩30,000" : country === "JP"
    ? `+¥${(JAPAN_SPECIAL_PRICE_JPY - JAPAN_STANDARD_PRICE_JPY).toLocaleString("en-US")}` : "+US$30";
  const countryNames = new Intl.DisplayNames([locale === "tl" ? "fil" : locale], {
    type: "region",
  });
  const countries = ["KR", ...Object.keys(catalog.shipping.countryRates ?? {})]
    .filter((value, index, values) => values.indexOf(value) === index && isActiveSalesCountry(value))
    .sort((a, b) => (countryNames.of(a) ?? a).localeCompare(countryNames.of(b) ?? b, locale));
  return (
    <>
      <div className="purchase-guide" aria-label={copy.title}>
        <div className="purchase-guide-selectors">
          <label>
            <span>
              <Globe2 size={15} aria-hidden="true" />
              {copy.language}
            </span>
            <select
              value={locale}
              onChange={(event) => setLocale(event.target.value as typeof locale)}
            >
              {LOCALES.map((language) => (
                <option key={language.id} value={language.id}>
                  {language.native}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>{copy.shipTo}</span>
            <select value={isActiveSalesCountry(country) ? country : ""} onChange={(event) => setCountry(event.target.value)}>
              <option value="">{copy.chooseCountry}</option>
              {countries.map((code) => (
                <option key={code} value={code}>
                  {countryNames.of(code) ?? code}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="purchase-guide-order-type" role="group" aria-label={specialCopy.special}>
          <button type="button" aria-pressed={!specialOrder} onClick={() => setSpecialOrder(false)}>
            {specialCopy.standard}
          </button>
          <button type="button" aria-pressed={specialOrder} onClick={() => setSpecialOrder(true)}>
            {specialCopy.special} <span>({specialExtra})</span>
          </button>
        </div>
        <div className="purchase-guide-total" aria-live="polite" aria-atomic="true">
          <span>{copy.total}</span>
          <strong>{quote.total === null ? "—" : quote.formatAmount(quote.total)}</strong>
        </div>
        <dl className="purchase-guide-breakdown">
          <div>
            <dt>{copy.item}{specialOrder ? ` · ${specialCopy.special}` : ""}</dt>
            <dd>{quote.itemPrice === null ? "—" : quote.formatAmount(quote.itemPrice)}</dd>
          </div>
          <div>
            <dt>{domestic ? t(locale).cart.shipping : copy.shipping}</dt>
            <dd>{quote.shippingPrice === null ? "—" : quote.formatAmount(quote.shippingPrice)}</dd>
          </div>
        </dl>
        <p className="purchase-guide-note">
          {country && !quote.salesAvailable
            ? guidance.salesUnavailable
            : quote.needsConsultation
            ? guidance.consult
            : country && !quote.shippingAvailable
              ? copy.unknownCountry
              : country
                ? specialOrder ? specialCopy.specialTotalNote : domestic ? `${specialCopy.standard} · ${copy.item}` : copy.totalNote
                : copy.chooseCountry}
        </p>
        {specialOrder && (
          <div className="purchase-guide-special-notice" data-special-order-notice>
            <p role="status">{specialCopy.notice}</p>
            {domestic ? (
              <Link className="purchase-guide-consult" to="/contact" search={{ lang: locale, country }}>
                {specialCopy.contactLabel}
                <ArrowUpRight size={17} aria-hidden="true" />
              </Link>
            ) : (
              <a className="purchase-guide-consult" href={specialOrderContactHref(locale, country)} target="_blank" rel="noopener noreferrer">
                {specialCopy.contactLabel}
                <ArrowUpRight size={17} aria-hidden="true" />
              </a>
            )}
          </div>
        )}
        <div className="purchase-guide-actions">
          <Link
            className="purchase-guide-start"
            to={specialOrder ? "/special" : "/customize"}
            search={{ lang: locale }}
            onClick={specialOrder ? undefined : () => setDraftSpecialOrder(false)}
          >
            {copy.startDesign}
            <ArrowUpRight size={19} aria-hidden="true" />
          </Link>
        </div>
        <p className="purchase-guide-guest">
          <Check size={16} aria-hidden="true" />
          <span>{domestic ? `${copy.domestic} ${copy.domesticFollowup}` : copy.guest}</span>
        </p>
        <p className="purchase-guide-production">
          <span>{copy.productionLabel}</span>
          <strong>{copy.production}</strong>
        </p>
        <aside className="purchase-guide-order-policy" aria-label={orderPolicy.title}>
          <strong>{orderPolicy.title}</strong>
          <ul>
            <li>{orderPolicy.returns}</li>
            <li>{orderPolicy.cancellation}</li>
            <li>{orderPolicy.paypalFee}</li>
          </ul>
        </aside>
        {quote.needsConsultation && (
          <aside className="purchase-guide-country-advisory" aria-live="polite">
            <strong>{guidance.noticeTitle}</strong>
            <p>{countryImportNotice(country, locale)}</p>
            <a href={`/contact?lang=${encodeURIComponent(locale)}&country=${encodeURIComponent(country)}`}>
              {guidance.consult}
              <ArrowUpRight size={17} aria-hidden="true" />
            </a>
          </aside>
        )}
        <details className="purchase-guide-details">
          <summary>
            {copy.help}
            <ChevronDown size={17} aria-hidden="true" />
          </summary>
          <div className="purchase-guide-expanded">
            {!domestic && (
              <>
                <p>{guidance.guestNote}</p>
                <p>{copy.transit}</p>
                {country ? <p>{countryImportNotice(country, locale)}</p> : <p>{copy.duties}</p>}
              </>
            )}
            {domestic && <p>{copy.domesticFollowup}</p>}
            {!["ko", "en", "ja", "zh", "zh-Hant", "es"].includes(locale) && <p>{copy.otherSectionsEnglish}</p>}
            <a href="#atelier">
              {copy.help}
              <span aria-hidden="true">↓</span>
            </a>
          </div>
        </details>
      </div>
      <div className="purchase-guide-mobile-visual" aria-hidden="true">
        <img src="/homepage/assets/hero-portrait.webp" alt="" width="1408" height="1408" />
      </div>
    </>
  );
}
