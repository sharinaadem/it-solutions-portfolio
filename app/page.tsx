import { Background } from "@/components/Background";
import { Build } from "@/components/Build";
import { Contact } from "@/components/Contact";
import { Intro } from "@/components/Intro";
import { Menu } from "@/components/Menu";
import { Skills } from "@/components/Skills";
import { TwoApps } from "@/components/TwoApps";
import { Work } from "@/components/Work";

export default function Home() {
  return (
    <>
      <Menu />
      <Intro />
      <main>
        <Work />
        <TwoApps />
        <Build />
        <Skills />
        <Background />
        <Contact />
      </main>
    </>
  );
}
