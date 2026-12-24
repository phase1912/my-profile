---
title: 'Test post: headings, a quote and code'
lead: 'This is test content for the build tests. It is never published: it lives under tests/ only.'
date: 2026-01-12
tags: [test, architecture]
---

This paragraph opens the first test post. It exists only to give the page some text to lay out.

## Why a test post

Test text for the first section. A second sentence makes the paragraph long enough to wrap on a phone, so the tests can look for sideways scroll with real words in the column.

> A test quote: the page draws it with a bar at the left.

## A little code

Test text before the code block.

```cs title="Test.cs"
public sealed record Money(decimal Amount, string Currency)
{
    // A test comment.
    public Money Add(Money other) =>
        Currency == other.Currency
            ? this with { Amount = Amount + other.Amount }
            : throw new InvalidOperationException("test");
}
```

## What comes last

Test text for the last section, so the contents list has three entries and the page scrolls.

- A test list item
- A second test list item
