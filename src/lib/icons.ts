import {
  siAndroid,
  siBehance,
  siBluesky,
  siBuymeacoffee,
  siCloudflare,
  siDevdotto,
  siDiscord,
  siDocker,
  siDribbble,
  siFigma,
  siGithub,
  siGitlab,
  siGo,
  siGooglecloud,
  siHashnode,
  siInstagram,
  siKofi,
  siKotlin,
  siLeetcode,
  siMastodon,
  siMedium,
  siMongodb,
  siNextdotjs,
  siNodedotjs,
  siReact,
  siReddit,
  siSpringboot,
  siStackoverflow,
  siSubstack,
  siTelegram,
  siThreads,
  siTwitch,
  siX,
  siYoutube,
} from "simple-icons";

export interface BrandIconEntry {
  title: string;
  path: string;
}

const LINKEDIN_PATH =
  "M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 0 1-2.063-2.065 2.064 2.064 0 1 1 2.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z";

const BRAND_ICON_MAP: Record<string, BrandIconEntry> = {
  android: { title: siAndroid.title, path: siAndroid.path },
  kotlin: { title: siKotlin.title, path: siKotlin.path },
  react: { title: siReact.title, path: siReact.path },
  nextdotjs: { title: siNextdotjs.title, path: siNextdotjs.path },
  nodedotjs: { title: siNodedotjs.title, path: siNodedotjs.path },
  springboot: { title: siSpringboot.title, path: siSpringboot.path },
  go: { title: siGo.title, path: siGo.path },
  mongodb: { title: siMongodb.title, path: siMongodb.path },
  docker: { title: siDocker.title, path: siDocker.path },
  googlecloud: { title: siGooglecloud.title, path: siGooglecloud.path },
  cloudflare: { title: siCloudflare.title, path: siCloudflare.path },
  github: { title: siGithub.title, path: siGithub.path },
  linkedin: { title: "LinkedIn", path: LINKEDIN_PATH },
  youtube: { title: siYoutube.title, path: siYoutube.path },
  instagram: { title: siInstagram.title, path: siInstagram.path },
  x: { title: siX.title, path: siX.path },
  discord: { title: siDiscord.title, path: siDiscord.path },
  bluesky: { title: siBluesky.title, path: siBluesky.path },
  threads: { title: siThreads.title, path: siThreads.path },
  reddit: { title: siReddit.title, path: siReddit.path },
  twitch: { title: siTwitch.title, path: siTwitch.path },
  leetcode: { title: siLeetcode.title, path: siLeetcode.path },
  medium: { title: siMedium.title, path: siMedium.path },
  mastodon: { title: siMastodon.title, path: siMastodon.path },
  telegram: { title: siTelegram.title, path: siTelegram.path },
  devdotto: { title: siDevdotto.title, path: siDevdotto.path },
  hashnode: { title: siHashnode.title, path: siHashnode.path },
  gitlab: { title: siGitlab.title, path: siGitlab.path },
  stackoverflow: { title: siStackoverflow.title, path: siStackoverflow.path },
  dribbble: { title: siDribbble.title, path: siDribbble.path },
  behance: { title: siBehance.title, path: siBehance.path },
  figma: { title: siFigma.title, path: siFigma.path },
  substack: { title: siSubstack.title, path: siSubstack.path },
  buymeacoffee: { title: siBuymeacoffee.title, path: siBuymeacoffee.path },
  kofi: { title: siKofi.title, path: siKofi.path },
};

export function getBrandIcon(key: string): BrandIconEntry | null {
  return BRAND_ICON_MAP[key.toLowerCase()] ?? null;
}
