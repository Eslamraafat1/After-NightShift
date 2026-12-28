import { RoleTabs } from "@/ui/tabs";
export default function Seller() { return <RoleTabs who="seller" tabs={[{ name: "index", label: "t_deck", icon: "deck" }, { name: "sales", label: "t_sales", icon: "orders" }, { name: "money", label: "t_money", icon: "money" }, { name: "store", label: "t_store", icon: "store" }]} />; }
