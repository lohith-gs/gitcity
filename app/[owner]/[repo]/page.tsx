import type { Metadata } from "next";
import CityApp from "@/components/CityApp";

interface Props {
  params: { owner: string; repo: string };
}

export function generateMetadata({ params }: Props): Metadata {
  return {
    title: `${params.owner}/${params.repo} · GitCity`,
    description: `Explore ${params.owner}/${params.repo} as a living low poly 3D city.`,
  };
}

export default function CityPage({ params }: Props) {
  return <CityApp owner={params.owner} repo={params.repo} />;
}
