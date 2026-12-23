---
game: A project is a set of jobs where some must wait for others; there is nothing to win or lose.
howToPlay: Edit the table of jobs and press Apply, tick the box to see the longest chain of jobs, then type an order for the jobs and press Schedule to see who does what, and when.
---

Many jobs depend on each other: you cannot paint the wall before it is built. Which jobs decide how long the whole project takes, and how should the work be handed out?

## The critical path

Draw each job as a node and an arrow from a job to every job that waits for it, with Start before the jobs that wait for nothing and End after the jobs nobody waits for. Every chain of jobs from Start to End has a total duration, and the project cannot finish sooner than the <i>longest</i> one: that chain is the [critical path](wiki:Critical_path_method). In the page&rsquo;s example it is B, E, H, C, G with 4 + 12 + 8 + 2 + 12 = 38. The logic test compared the applet&rsquo;s way of listing every path with a longest-path calculation on every project of up to four jobs, and they always agreed. If two chains tie, the applet keeps the first it finds.

## Priority lists

With only a few workers you also need an order. A [priority list](wiki:List_scheduling) says: whenever someone is free, give them the first job on the list whose earlier jobs are all done. Different lists can give different finishing times, and none can beat the critical path or the total work divided by the number of workers. The test ran every order of every project of up to five jobs on two to five workers and checked all of this against a second, independent simulation.

## When more workers stop helping

With as many workers as jobs, the finishing time is exactly the critical path: extra workers cannot shorten it. In the page&rsquo;s example two workers reach 38 with a good list such as B E A D F I H C G, but a careless one can cost 3 more: A B C D F E G H I finishes at 41, because F starts before E and so holds E back. The test tried all 362,880 orders of the nine jobs: on two workers exactly half finish at 38 and half at 41, and on three, four or five workers every order finishes at 38.

The page says that ticking &ldquo;Compute critical path&rdquo; also makes the timeline show a schedule from the critical path algorithm. The applet does not do that: ticking only draws the critical path on the graph, and the timeline always uses the list you type. This port does the same.

:::tip
On 2 processors, schedule A B C D E F G H I (38), then swap E and F (41). Now try 3 processors with any list at all.
:::
