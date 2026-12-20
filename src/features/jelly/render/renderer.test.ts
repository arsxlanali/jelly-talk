import { describe, expect, it } from "vitest";
import { cast } from "@/features/characters/cast";
import { blendLooks } from "./renderer";

const pip = cast.pip.look;
const sterling = cast.sterling.look;

describe("blendLooks", () => {
  it("is the first character at 0 and the second at 1", () => {
    expect(blendLooks(pip, sterling, 0).face[1]).toBeCloseTo(pip.face.eyeY);
    expect(blendLooks(pip, sterling, 1).face[1]).toBeCloseTo(sterling.face.eyeY);
    expect(blendLooks(pip, sterling, 1).colors.base[0]).toBeCloseTo(0x74 / 255);
  });

  it("melts the ears away when an eared character turns into one without, keeping where they grew", () => {
    const [x, y, length] = blendLooks(pip, sterling, 0.5).ears;
    expect(length).toBeCloseTo((pip.ears?.length ?? 0) / 2);
    expect([x, y]).toEqual(pip.ears?.root);
    expect(blendLooks(pip, sterling, 1).ears[2]).toBe(0);
    expect(blendLooks(sterling, pip, 0).ears[2]).toBe(0);
  });
});
