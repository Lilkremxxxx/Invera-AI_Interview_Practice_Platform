import { render } from "@testing-library/react";
import { expect, it } from "vitest";

import { BrandIcon } from "../components/layout/BrandIcon";

it("keeps its colours next to a hidden copy: each icon paints with its own gradients", () => {
  const { container } = render(<><BrandIcon /><BrandIcon /></>);
  const ids = [...container.querySelectorAll("[id]")].map(({ id }) => id);

  expect(new Set(ids).size).toBe(ids.length);
  for (const icon of container.querySelectorAll("svg")) {
    const used = [...icon.innerHTML.matchAll(/url\(#([^)]+)\)/g)].map(([, id]) => id);
    expect(used).toHaveLength(4);
    for (const id of used) expect([...icon.querySelectorAll("[id]")].some((element) => element.id === id)).toBe(true);
  }
});
