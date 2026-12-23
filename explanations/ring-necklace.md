---
game: "Find the secret necklace: set its beads to 1, &minus;1 or 0 so that multiplying gives exactly the target numbers."
howToPlay: Click a bead of the secret to change it. Each bead you switch on adds a turned copy of the top necklace, shown in the table.
---

The lattices used by ML-KEM and ML-DSA are not just any lattices. Their points are necklaces like these, with 256 beads, and that extra structure is what makes them fast. It is also what a title like "quantum algorithms for module lattices over power-of-two cyclotomic rings" is about.

## A ring where x<sup>n</sup> = &minus;1

A necklace with `n` beads is a polynomial `a₀ + a₁x + … + aₙ₋₁xⁿ⁻¹`. Here we multiply them with one extra rule, `xⁿ = &minus;1`. That makes the [quotient ring](wiki:Quotient_ring) `ℤ[x]/(xⁿ + 1)`. Multiplying by `x` turns the necklace one step, and the bead that wraps past the top changes sign (red in the table). Turn `n` times and every bead has changed sign; turn `2n` times and you are back where you started.

## Roots of unity

When `n` is a power of two, `xⁿ + 1` is a [cyclotomic polynomial](wiki:Cyclotomic_polynomial): its roots are the complex numbers `ζ` with `ζ²ⁿ = 1` but `ζⁿ = &minus;1`, the odd powers of a [2n-th root of unity](wiki:Root_of_unity). This is the "power-of-two cyclotomic ring". Each necklace is also a point of an `n`-dimensional lattice, and turning it keeps its length (the logic test checks this), so every lattice point comes with `2n` turned copies of itself. A "module of small rank" is a short list of necklaces, 2 to 4 of them in ML-KEM, rather than one.

## Why the secret is safe in real life

Every puzzle here has exactly one secret with beads in {&minus;1, 0, 1}, checked by trying all 81 or 6,561 possibilities. But you never really need to guess: `a &times; s = t` is `n` ordinary equations in `n` unknowns, and [elimination](wiki:Gaussian_elimination) solves them at once. Real systems therefore publish `t = a &times; s + e`, with a small random error `e` and the numbers taken modulo a prime. That is Ring (or Module) Learning With Errors, and recovering `s` from it is as hard as finding short vectors in these structured lattices, as far as anyone knows. Faster quantum attacks on such lattices would be big news, because of exactly this structure.

:::tip
In the first puzzle the target is the necklace turned once. Which secret bead does that, and what happens to the 4?
:::
