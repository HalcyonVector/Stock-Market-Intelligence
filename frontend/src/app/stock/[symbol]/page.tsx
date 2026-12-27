import { StockIntelligence } from "@/components/stock/StockIntelligence";

export default async function StockPage(props: { params: Promise<{ symbol: string }> }) {
  const { symbol } = await props.params;
  return <StockIntelligence symbol={symbol.toUpperCase()} />;
}
