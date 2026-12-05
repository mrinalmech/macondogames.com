import { Holder } from "@/components/shared/holder/holder";
import { site } from "@/lib/site";
import styles from "./channels.module.scss";

const channels = [
  { label: "Email", value: site.email, href: `mailto:${site.email}` },
  { label: "Community", value: "Discord", href: "https://discord.gg/qVBvuy7Ny3" },
  { label: "Wishlist", value: "Steam", href: "https://store.steampowered.com/app/1073970/" },
];

export function Channels() {
  return (
    <Holder aside preload>
      <h2 className={styles.heading}>Comms</h2>
      <dl className={styles.channels}>
        {channels.map((channel) => (
          <div key={channel.label} className={styles.channel}>
            <dt>{channel.label}</dt>
            <dd>
              <a
                className={styles.link}
                href={channel.href}
                {...(channel.href.startsWith("http") ? { target: "_blank", rel: "noreferrer" } : {})}
              >
                {channel.value}
              </a>
            </dd>
          </div>
        ))}
      </dl>
    </Holder>
  );
}
