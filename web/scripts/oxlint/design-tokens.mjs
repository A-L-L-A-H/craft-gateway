/*
Copyright (C) 2023-2026 A-L-L-A-H
CRAFT — GATEWAY — E-ISP

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as
published by the Free Software Foundation, either version 3 of the
License, or (at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
GNU Affero General Public License for more details.

You should have received a copy of the GNU Affero General Public License
along with this program. If not, see <https://www.gnu.org/licenses/>.

See NOTICE for the origin of this project.
*/
/**
 * Keeps the interface on the design tokens.
 *
 * The theme layer defines about forty-five semantic tokens, and the presets
 * remap the surfaces through color-mix(). A class such as `bg-blue-500` does
 * not take part in that, so it stays the same colour in every preset and in
 * both modes. The rule reports those classes, and any literal colour in the
 * source, so the drift cannot grow back.
 *
 * The rule is a warning rather than an error because a vendor brand colour
 * has to stay literal. Those files are listed in the allow list below, with
 * the reason, so the exception is visible.
 */

/** The Tailwind palette names that carry a colour. */
const PALETTE_COLOURS = [
  'amber',
  'azure',
  'blue',
  'cyan',
  'emerald',
  'fuchsia',
  'gray',
  'green',
  'indigo',
  'lime',
  'magenta',
  'neutral',
  'orange',
  'pink',
  'purple',
  'red',
  'rose',
  'sky',
  'slate',
  'stone',
  'teal',
  'violet',
  'white',
  'yellow',
  'zinc',
]

/** The palette shades Tailwind ships. */
const PALETTE_SHADES = [
  '50',
  '100',
  '200',
  '300',
  '400',
  '500',
  '600',
  '700',
  '800',
  '900',
  '950',
]

/**
 * Files that are allowed to keep literal colours, with the reason. A vendor
 * logo colour is part of the brand and cannot follow a theme.
 */
const ALLOWED_FILES = [
  // Vendor and payment provider brand marks.
  'src/features/rankings/components/market-share-section.tsx',
  'src/features/wallet/constants.ts',
  // The chart library reads its colours from the DOM, not from the class
  // list, so the values live in the selector and not in a class.
  'src/components/ui/chart.tsx',
  // The chart library carries its own palette and its own border colour.
  'src/features/dashboard/lib/charts.ts',
  // The syntax highlighting theme is the editor's own palette.
  'src/components/ai-elements/code-block.tsx',
  // The preset swatches are the palette definition itself.
  'src/lib/theme-customization.ts',
  // A canvas gradient is a picture, not a themed surface: the colours are
  // painted once and do not follow the palette.
  'src/features/task-plugins/components/request-plugin-try-panel.tsx',
  // The chart library paints onto a canvas and takes its colours as values.
  'src/features/pricing/components/model-details-charts.tsx',
  'src/features/rankings/components/models-section.tsx',
  // The flow diagram draws its own shapes.
  'src/features/dashboard/lib/flow.ts',
  // The browser reads the theme colour as a literal value, not as a custom
  // property.
  'src/components/theme-switch.tsx',
  // The point sits on top of a coloured line and has to stay readable
  // against it.
  'src/components/ai-elements/connection.tsx',
  // The terminal preview paints a dark canvas of its own.
  'src/features/home/components/hero-terminal-demo.tsx',
  // Brand assets.
  'src/assets/',
]

const PALETTE_PATTERN = new RegExp(
  `\\b(?:${PALETTE_COLOURS.join('|')})-(?:${PALETTE_SHADES.join('|')})\\b`
)

/** A literal colour: a hex value, or a raw rgb()/hsl() function. */
const HEX_PATTERN = /#[0-9a-fA-F]{3,8}\b/
const FUNCTION_PATTERN = /\b(?:rgb|rgba|hsl|hsla|oklch|oklab)\s*\(/

function isAllowed(filePath) {
  // A test fixture is not what a reader sees.
  if (/(?:^|[\\/])__tests__[\\/]/.test(filePath)) return true
  if (/\.(?:test|spec)\.[jt]sx?$/.test(filePath)) return true
  return ALLOWED_FILES.some((allowed) => filePath.includes(allowed))
}

/** Read the string values out of a node, so a class name is inspected. */
function stringValues(node) {
  const values = []
  if (!node) return values

  if (node.type === 'Literal' && typeof node.value === 'string') {
    values.push(node.value)
    return values
  }
  if (node.type === 'TemplateLiteral') {
    for (const quasi of node.quasis) {
      if (typeof quasi.value.cooked === 'string') {
        values.push(quasi.value.cooked)
      }
    }
    return values
  }
  if (node.type === 'JSXExpressionContainer') {
    return stringValues(node.expression)
  }
  if (node.type === 'ConditionalExpression') {
    return [...stringValues(node.consequent), ...stringValues(node.alternate)]
  }
  if (node.type === 'LogicalExpression') {
    return [...stringValues(node.left), ...stringValues(node.right)]
  }
  if (node.type === 'ArrayExpression') {
    return node.elements.flatMap((element) => stringValues(element))
  }
  if (node.type === 'CallExpression') {
    const args = node.arguments ?? []
    return args.flatMap((argument) => stringValues(argument))
  }
  if (
    [
      'TSAsExpression',
      'TSTypeAssertion',
      'TSNonNullExpression',
      'TSSatisfiesExpression',
      'ChainExpression',
    ].includes(node.type)
  ) {
    return stringValues(node.expression)
  }
  return values
}

export default {
  rules: {
    'design-tokens': {
      meta: {
        type: 'suggestion',
        schema: [],
        messages: {
          palette:
            'Use a semantic token (bg-primary, text-muted-foreground, ...) instead of the raw palette class "{{value}}". A palette class does not follow the theme presets.',
          literal:
            'Use a semantic token instead of the literal colour "{{value}}". A literal colour does not follow the theme presets.',
        },
      },
      create(context) {
        const filePath = context.filename ?? context.physicalFilename ?? ''
        if (isAllowed(filePath)) return {}

        function report(node) {
          // A comment mentions colours; it does not style anything.
          if (node.type === 'Line' || node.type === 'Block') return
          for (const value of stringValues(node)) {
            const palette = PALETTE_PATTERN.exec(value)
            if (palette) {
              context.report({
                node,
                messageId: 'palette',
                data: { value: palette[0] },
              })
              continue
            }
            const literal =
              HEX_PATTERN.exec(value) ?? FUNCTION_PATTERN.exec(value)
            if (literal) {
              context.report({
                node,
                messageId: 'literal',
                data: { value: literal[0] },
              })
            }
          }
        }

        return {
          Literal: report,
          TemplateElement: report,
          JSXExpressionContainer: report,
        }
      },
    },
  },
}
