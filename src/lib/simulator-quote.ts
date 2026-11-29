import { countryImportPolicy } from "./country-import-policy";
import { japanYenQuote, type PaymentCurrency } from "./order-money";
import type { Product } from "./products";
import { quoteShipping, type ShippingSettings } from "./shipping";
import { specialOrderProduct } from "./special-order";

/** One custom pair, using the catalog price for its model and standard shipping. */
export function simulatorQuote({ product, specialOrder, country, shipping, locale }: {
  product: Product | undefined;
  specialOrder: boolean;
  country: string;
  shipping: ShippingSettings;
  locale: string;
}) {
  const policy = countryImportPolicy(country);
  const domestic = policy.country === "KR";
  const priced = product && specialOrderProduct(product, specialOrder);
  const freight = quoteShipping({
    country: policy.country,
    method: "standard",
    subtotalKrw: priced?.priceKrw ?? 0,
    subtotalUsd: (priced?.priceUsd ?? 0) / 100,
    qty: 1,
    items: priced ? [{ ...priced, qty: 1 }] : undefined,
    settings: shipping,
  });
  const yen = priced && japanYenQuote(policy.country, [
    { productId: priced.id, qty: 1, priceUsd: priced.priceUsd / 100 },
  ]);
  const currency: PaymentCurrency = domestic ? "KRW" : yen ? "JPY" : "USD";
  const catalogPrice = priced ? (domestic ? priced.priceKrw : priced.priceUsd / 100) : null;
  const itemPrice = yen?.unitPricesJpy[0] ?? catalogPrice;
  const shippingPrice = yen?.shippingJpy ?? (domestic ? freight.krw : freight.usd);
  const needsConsultation = !domestic && policy.consultationRequired;
  const canQuote = itemPrice !== null && freight.available && !needsConsultation;
  const fractionDigits = currency === "USD" ? 2 : 0;
  const formatter = new Intl.NumberFormat(locale === "tl" ? "fil" : locale, {
    style: "currency",
    currency,
    currencyDisplay: "code",
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  });
  return {
    itemPrice,
    shippingPrice: canQuote ? shippingPrice : null,
    total: canQuote ? itemPrice + shippingPrice : null,
    currency,
    formatAmount: formatter.format,
    salesAvailable: policy.salesAvailable,
    needsConsultation,
    shippingAvailable: freight.available,
  };
}
