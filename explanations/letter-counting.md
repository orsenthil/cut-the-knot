---
game: A sentence talks about its own letters, and you change the two numbers in it. Can you make it tell the truth?
howToPlay: "Press a number's left or right side to change it (it wraps round at 0 and 999), or press Iterate to let the sentence replace the numbers with the counts it finds."
---

The sentence on this page counts its own letters. That is a strange thing to ask of a sentence: the numbers it says change how many letters it has, and that changes the numbers it should say.

## What counts as a letter

A, e, i, o and u are [vowels](wiki:Vowel); every other letter is a [consonant](wiki:Consonant), y included. Spaces, digits, brackets and the full stop count for nothing. Every letter of the sentence counts, including the words that spell the two numbers out: the number in brackets, (123), has no letters of its own, but *one hundred twenty three* has plenty.

## The answer that almost works

If the spelled-out numbers were *not* counted, the puzzle would have a neat answer: the sentence is true when both numbers equal the letters in the words that never change. Those words have 15 vowels and 28 consonants, so &ldquo;This sentence is composed of 15 vowels and 28 consonants&rdquo; would be true; for the &ldquo;contains&rdquo; version it is 13 and 26. That is the pair people usually quote.

The applet counts the spelled numbers too, and then there is no answer at all. Searching every pair from 0 to 999 finds no pair that makes the sentence true. The page asks &ldquo;Can you find a pair of integers that would make the sentence correct?&rdquo; &mdash; with the applet&rsquo;s counting there is none, and its message &ldquo;Which is true!&rdquo; can never appear.

## Why the numbers loop

Press Iterate and each number is replaced by the count it claims. That is one step of a [fixed-point iteration](wiki:Fixed-point_iteration): a true sentence would be a [fixed point](wiki:Fixed_point_(mathematics)) of the step. Starting from 123 and 200 the numbers go 25 and 49, then 21 and 41, then 21 and 39, then 21 and 41 again: a two-step cycle. Auto keeps going forever because the sentence is never true. No starting pair is a fixed point, and every starting pair ends in a cycle of length 2 or 3 &mdash; this sentence has two 2-cycles and two 3-cycles.

A detail of the applet: it builds a number&rsquo;s words as units, tens, &ldquo;hundred&rdquo;, hundreds digit, and then inserts them one at a time in front of the number, which reverses them into ordinary English. The order does not change the count.

## A sentence about itself

This is [self-reference](wiki:Self-reference) in its gentlest form: the sentence&rsquo;s subject is the sentence. &ldquo;This sentence is false&rdquo; cannot be either true or false, but this sentence is simply false for every pair, and pressing Iterate is a way of searching for a truth that is not there.

The live page still shows a picture of the applet, since browsers no longer run Java. The sentence and the starting numbers 123 and 200 come from the applet tag in the archived copy of the page; the class&rsquo;s own default sentence says &ldquo;contains&rdquo; instead of &ldquo;is composed of&rdquo;, and the page&rsquo;s version is the one ported here.

:::tip
Press Iterate twice from 21 and 41 and watch them swap. Then set the numbers to 15 and 28 by hand: the sentence still says it is not true, because *fifteen* and *twenty eight* add letters of their own.
:::
