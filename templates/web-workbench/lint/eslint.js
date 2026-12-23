const TYPO_MESSAGE =
  "No LITERAL inline font-size/weight/family. Use a scale token (var(--small-size) …) or a kit typography class (.mt-h1…mt-caption / .mt-body / .mt-small). var(--…) and dynamic expressions are allowed.";
const COLOR_MESSAGE =
  "No LITERAL inline color/background/shadow. Use a token (var(--fg-1), var(--bg-surface), var(--shadow-sm) …). var(--…), transparent/currentColor/none, and dynamic expressions are allowed.";

const TYPO_KEYS = "/^(fontSize|fontWeight|fontFamily|font)$/";
const COLOR_KEYS =
  "/^(color|background|backgroundColor|borderColor|borderTopColor|borderRightColor|borderBottomColor|borderLeftColor|outlineColor|caretColor|textDecorationColor|columnRuleColor|boxShadow|fill|stroke)$/";

const COLOR_VALUE_OK =
  "/^(?:var\\(|transparent$|currentColor$|inherit$|initial$|unset$|revert$|none$)/";
const TYPO_VALUE_OK = "/^var\\(/";

/** Match both Identifier and quoted string keys; exclude key Literal itself. */
const inlineStyleSelectors = (keys, valueGuard) => [
  `JSXAttribute[name.name='style'] Property[key.name=${keys}] > Literal:not([value=${valueGuard}])`,
  `JSXAttribute[name.name='style'] Property[key.value=${keys}] > Literal:not([value=${valueGuard}]):not([value=${keys}])`,
];

const restrict = (keys, valueGuard, message) =>
  inlineStyleSelectors(keys, valueGuard).map((selector) => ({ selector, message }));

export default [
  {
    rules: {
      "no-restricted-syntax": [
        "error",
        ...restrict(TYPO_KEYS, TYPO_VALUE_OK, TYPO_MESSAGE),
        ...restrict(COLOR_KEYS, COLOR_VALUE_OK, COLOR_MESSAGE),
      ],
    },
  },
];
