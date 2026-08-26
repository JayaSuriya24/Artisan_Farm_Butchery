import { LinkButton } from "@/components/ui/link-button";

export default function HomePage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
      <h1 className="display max-w-3xl text-5xl leading-[1.05] text-ivory sm:text-6xl">
        Meat with a name, a farm and a dressing time.
      </h1>
      <p className="mt-6 max-w-prose text-lg leading-relaxed text-ivory/72">
        Every order carries a batch passport: which farm, how old the animal was, what it ate, when it was dressed,
        which lab cleared it, and the temperature it has been held at since. Cut to your kitchen&rsquo;s specification
        and delivered across Chennai before nine.
      </p>
      <div className="mt-8">
        <LinkButton href="/shop" size="lg">
          Browse the range
        </LinkButton>
      </div>
    </div>
  );
}
