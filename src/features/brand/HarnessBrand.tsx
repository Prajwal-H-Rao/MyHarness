import Link from "next/link";
import HubOutlinedIcon from "@mui/icons-material/HubOutlined";

export function HarnessBrand() {
  return (
    <Link aria-label="Harness home" className="harness-brand" href="/">
      <span className="brand-mark">
        <HubOutlinedIcon aria-hidden="true" />
      </span>
      <span>Harness</span>
    </Link>
  );
}
