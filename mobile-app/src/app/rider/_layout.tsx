import { NewRuns } from "@/ui/new-runs";
import { RoleTabs } from "@/ui/tabs";
export default function Rider() { return <><NewRuns /><RoleTabs who="rider" tabs={[{ name: "index", label: "t_runs", icon: "bike" }, { name: "cash", label: "t_cash", icon: "money" }]} /></>; }
