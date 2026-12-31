/// <reference types="bun" />
import { expect, test } from "bun:test";
import { editMemorySearch, memorySearch, questionDestination } from "../question-search";

test("the question goes to the list out of the address and is cleared with it", () => {
  const destination = questionDestination(" When do we ship? ", "work");
  expect(destination.search).toEqual({ folder: "work" });
  const first = memorySearch(destination.search, destination.state.memoryQuestion);
  expect(first).toEqual({ folder: "work", query: "When do we ship?" });
  expect(editMemorySearch("ship", first.query)).toEqual({ query: undefined, state: { memoryQuestion: "ship" } });
  expect(editMemorySearch("", first.query)).toEqual({ query: undefined, state: { memoryQuestion: undefined } });
  expect(editMemorySearch("usual search").query).toBe("usual search");
});

test("the question fits the search limit without splitting a character", () => {
  expect(questionDestination("a".repeat(1000), null).state.memoryQuestion).toBe("a".repeat(200));
  expect(questionDestination(`${"a".repeat(199)}📅 agenda`, null).state.memoryQuestion).toBe("a".repeat(199));
});
