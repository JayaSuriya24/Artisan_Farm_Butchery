import { LinkButton } from "@/components/ui/link-button";

/**
 * The home page, bilingual with Tamil leading.
 *
 * Tamil sits first and larger because the audience reads it first; English follows as
 * the second voice. Both live inside one <h1> so the page keeps a single heading, and
 * the Tamil carries lang="ta" so it is announced and shaped correctly — Fraunces has
 * no Tamil glyphs, so .ta routes it to Noto Sans Tamil.
 *
 * Note how the sizes are placed: the CONTAINER carries the type scale and the Tamil
 * inherits it, because .ta sets font-size: 1.12em and would override a text-* utility
 * put on the same element (see app/globals.css). Sizing the parent is what makes
 * "one step larger than the adjacent Latin" hold at every breakpoint.
 *
 * The cold-chain phrase says how cold we have kept it rather than promising a live
 * history: OQ-5 settled that a batch carries one recorded reading with a timestamp,
 * not a feed. The passport is the product, so the headline cannot claim more than the
 * passport shows.
 */
export default function HomePage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
      <h1 className="max-w-3xl text-3xl sm:text-4xl">
        <span lang="ta" className="ta block leading-[1.3] text-ivory">
          கறிக்கு ஒரு பேரு, ஒரு பண்ணை, ஒரு வெட்டுன நேரம்.
        </span>
        <span className="display mt-4 block text-[0.72em] leading-[1.15] text-ivory/72">
          Meat with a name, a farm, and a harvest time.
        </span>
      </h1>

      <div className="mt-8 max-w-prose text-lg">
        <p lang="ta" className="ta leading-relaxed text-ivory">
          ஒவ்வொரு ஆர்டரோடயும் ஒரு பேட்ச் பாஸ்போர்ட் வரும் — எந்த பண்ணை, என்ன தீவனம், எப்போ வெட்டுனோம்,
          லேப் சான்று, எவ்வளவு குளிர்ல வெச்சிருக்கோம், எல்லாமே அதுல இருக்கும். உங்க சமையலுக்கு எப்படி
          வேணுமோ அப்படியே வெட்டி, சென்னை முழுக்க காலை 9 மணிக்கு முன்னாடி டெலிவரி.
        </p>

        <p className="mt-5 text-[0.89em] leading-relaxed text-ivory/72">
          Every order carries a batch passport: the farm of origin, diet, harvest timestamp, safety lab clearance, and
          the temperature it has been held at since. Cut to your kitchen&rsquo;s exact specification and delivered
          across Chennai before 9:00&nbsp;AM.
        </p>
      </div>

      <div className="mt-10">
        <LinkButton href="/shop" size="lg">
          Browse the range
        </LinkButton>
      </div>
    </div>
  );
}
