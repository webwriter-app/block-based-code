<!-- webwriter:metadata:start -->
# Block Based Code (`@webwriter/block-based-code@2.1.2`)
[License: MIT](LICENSE) · Version 2.1.2 · `npm install @webwriter/block-based-code`

Build programs with visual blocks and run them in the browser.
<!-- webwriter:metadata:end -->

<!-- webwriter:manual:start -->
Offer only the blocks the task needs, and add `read-only` for a demonstration that learners run but cannot change. Programs are not checked automatically.

### Writing the data block

Blockly's format nests each block inside the block before it or around it, so write the data block indented like this minimal start script, with each closing brace under the line that opened it. One brace too many or too few makes the widget ignore the whole block and show an empty program with every block offered. A further block of the script goes into the `next` of the last one.

```html
<webwriter-block-based-code><script type="application/json" slot="data">
{
  "usableBlocks": ["events:when_start_clicked", "motions:set_xy", "looks:say"],
  "editorState": {
    "blocks": {
      "languageVersion": 0,
      "blocks": [
        {
          "type": "events:when_start_clicked", "id": "b1", "x": 20, "y": 20,
          "inputs": {
            "SUBSTACK": {
              "block": {
                "type": "motions:set_xy", "id": "b2",
                "inputs": {
                  "X": {"shadow": {"type": "math:number", "id": "b3", "fields": {"NUM": 400}}},
                  "Y": {"shadow": {"type": "math:number", "id": "b4", "fields": {"NUM": 300}}}
                },
                "next": {
                  "block": {
                    "type": "looks:say", "id": "b5",
                    "inputs": {
                      "TEXT": {"shadow": {"type": "text:string", "id": "b6", "fields": {"TEXT": "Hello!"}}}
                    }
                  }
                }
              }
            }
          }
        }
      ]
    }
  }
}
</script></webwriter-block-based-code>
```

### How programs run

Each hat block's script runs on its own, at the same time as the others; triggering a script that still runs restarts it. Each block takes 0.1 s by default, so loops run visibly. Start does not reset the stage: the sprite, background, speech bubble and variables keep their state until the learner clicks Reset Stage, so set them at the beginning of the start script. Variables are shared by all scripts and read 0 until set. The stage does not show them; to show a value such as a score, let the sprite say it. Nothing keeps the sprite on the stage; it can move out of view.

Limits: one sprite and one stage type; no costumes, pen, lists or custom blocks. The attributes of version 1 (`readonly`, `stagetype`, `usableblocks`, `editorstate`) are not read.
<!-- webwriter:manual:end -->

<!-- webwriter:reference:start -->
## Usage
Each widget is a custom element with a script and a stylesheet. From a CDN:

```html
<link href="https://cdn.jsdelivr.net/npm/@webwriter/block-based-code/dist/widgets/webwriter-block-based-code.css" rel="stylesheet">
<script type="module" src="https://cdn.jsdelivr.net/npm/@webwriter/block-based-code/dist/widgets/webwriter-block-based-code.js"></script>
<webwriter-block-based-code></webwriter-block-based-code>
```

With a bundler, run `npm install @webwriter/block-based-code` and import `@webwriter/block-based-code/widgets/webwriter-block-based-code.js`.

## `WebwriterBlockBasedCode` (`<webwriter-block-based-code>`)

A Scratch-like programming activity: learners snap blocks into scripts that move, turn, recolor
and speak for a bunny sprite on an 800×600 canvas, then run them. Use it for tasks with a visible
result: a program to complete, a bug to fix, a worked example to change.

Its content is one data block with the blocks the toolbox offers and the starting program. Without it,
or when its text is not valid JSON, the program is empty and every block is offered.

The editor and the stage sit side by side, stacked below 560px of width. On paper the whole program,
the current picture of the stage and the program text are printed. The program exports as JavaScript,
as a `pre` element and as JSON in the data block's format, which it also imports.

| Name (Attribute Name) | Type | Description | Default |
| :-- | :-- | :-- | :-- |
| `readOnly` (`read-only`) | `boolean` | Boolean; present locks the program for learners: no toolbox, and blocks cannot be added, moved, edited or deleted, but the stage still works: Start, Stop, Reset Stage, sprite clicks and keys. Absent (the default), learners change it freely. Authors can always edit it in WebWriter. | `false` |
| `stageType` (`stage-type`) | `"canvas"` | What the program controls. `canvas`, the default and only value: an 800×600 stage with one bunny sprite; the data block's schema gives its coordinates. | - |

**Data block:** The blocks the toolbox offers and the program, in Blockly's JSON workspace format.

<details>
<summary>JSON Schema</summary>

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://cdn.jsdelivr.net/npm/@webwriter/block-based-code@2/schemas/program.schema.json",
  "title": "Block program",
  "description": "The toolbox and the program of a <webwriter-block-based-code>. {} is an empty program with every block offered, and so is text that is not valid JSON. The stage is 800×600 pixels, origin top left, y downward; the sprite, 100×100 pixels, is placed by its centre and starts at (400, 300) facing right (direction 0). Angles are degrees, times seconds.",
  "type": "object",
  "properties": {
    "usableBlocks": {
      "type": "array",
      "description": "The blocks the toolbox offers. Categories appear in the order of their first id; \"variables\" (set and get blocks) always comes last. Include the hats the task needs, or a deleted one cannot be rebuilt. Without the key every block is offered; [] offers none.",
      "items": {
        "enum": [
          "events:when_start_clicked",
          "events:when_sprite_clicked",
          "events:when_key_pressed",
          "controls:wait",
          "controls:repeat",
          "controls:forever",
          "controls:if",
          "controls:if_else",
          "controls:stop",
          "operators:sum",
          "operators:subtract",
          "operators:multiply",
          "operators:divide",
          "operators:random",
          "operators:greater",
          "operators:smaller",
          "operators:equal",
          "operators:and",
          "operators:or",
          "operators:not",
          "operators:join",
          "operators:absolute",
          "motions:move",
          "motions:rotate",
          "motions:set_rotation",
          "motions:set_x",
          "motions:set_y",
          "motions:set_xy",
          "motions:get_x",
          "motions:get_y",
          "looks:say",
          "looks:say_for_seconds",
          "looks:set_color",
          "looks:set_background_color",
          "sensing:timer",
          "sensing:reset_timer",
          "sounds:play",
          "sounds:play_until_done",
          "sounds:stop_all_sounds",
          "variables"
        ]
      }
    },
    "editorState": {
      "type": "object",
      "description": "The program, in Blockly's JSON workspace format, where each block nests inside the block before it or around it. Write it indented, one level per line, so that each closing brace sits under the line that opened it: one brace too many or too few makes the whole data block unreadable. The widget writes it back on every change.",
      "properties": {
        "blocks": {
          "type": "object",
          "description": "The blocks.",
          "required": [
            "blocks"
          ],
          "properties": {
            "languageVersion": {
              "type": "integer",
              "description": "Blockly's format version: 0."
            },
            "blocks": {
              "type": "array",
              "description": "The top-level blocks, each with its nested blocks.",
              "items": {
                "$ref": "#/$defs/top"
              }
            }
          }
        },
        "variables": {
          "type": "array",
          "description": "The variables, shared by all scripts.",
          "items": {
            "type": "object",
            "required": [
              "name",
              "id"
            ],
            "properties": {
              "name": {
                "type": "string",
                "description": "The name on the blocks and in the program text."
              },
              "id": {
                "type": "string",
                "description": "What VAR fields refer to; the name works well."
              }
            }
          }
        }
      }
    }
  },
  "$defs": {
    "block": {
      "type": "object",
      "description": "What every block and shadow has. Its type decides its fields and inputs. Learners can move, edit and delete it unless the widget is read-only or deletable, movable or editable is false.",
      "required": [
        "type"
      ],
      "properties": {
        "type": {
          "type": "string",
          "description": "The block type. An unknown type stops the program from loading."
        },
        "id": {
          "type": "string",
          "description": "Unique in the program, such as \"b1\". Optional, but without ids the widget writes random ones into the data block on load."
        },
        "deletable": {
          "type": "boolean",
          "description": "false: learners cannot delete it."
        },
        "movable": {
          "type": "boolean",
          "description": "false: learners cannot move it."
        },
        "editable": {
          "type": "boolean",
          "description": "false: learners cannot change its fields."
        },
        "fields": {
          "type": "object",
          "description": "Field values by field name."
        },
        "inputs": {
          "type": "object",
          "description": "The content of each input, by input name. Only the inputs of its type: another name stops the program from loading."
        },
        "next": {
          "type": "object",
          "description": "The block below it, as {\"block\": …}. Hats, reporters, controls:forever and controls:stop have none.",
          "properties": {
            "block": {
              "$ref": "#/$defs/statement"
            }
          },
          "additionalProperties": false
        }
      }
    },
    "num": {
      "type": "object",
      "description": "Number input: a math:number shadow with the value learners can type over; a reporter block beside it covers the shadow until a learner removes it. Leave none empty: that can stop the program from running.",
      "properties": {
        "shadow": {
          "$ref": "#/$defs/number"
        },
        "block": {
          "$ref": "#/$defs/numberValue"
        }
      },
      "additionalProperties": false,
      "examples": [
        {
          "shadow": {
            "type": "math:number",
            "id": "b3",
            "fields": {
              "NUM": 10
            }
          }
        }
      ]
    },
    "txt": {
      "type": "object",
      "description": "Text input: like a number input, with a text:string or math:number shadow and a number or text reporter.",
      "properties": {
        "shadow": {
          "anyOf": [
            {
              "$ref": "#/$defs/text"
            },
            {
              "$ref": "#/$defs/number"
            }
          ]
        },
        "block": {
          "$ref": "#/$defs/textValue"
        }
      },
      "additionalProperties": false
    },
    "any": {
      "type": "object",
      "description": "Value input: like a number input, with a math:number or text:string shadow and any reporter.",
      "properties": {
        "shadow": {
          "anyOf": [
            {
              "$ref": "#/$defs/number"
            },
            {
              "$ref": "#/$defs/text"
            }
          ]
        },
        "block": {
          "$ref": "#/$defs/anyValue"
        }
      },
      "additionalProperties": false
    },
    "bool": {
      "type": "object",
      "description": "Condition: {\"block\": …} with a boolean reporter, no shadow. Empty is false.",
      "properties": {
        "block": {
          "$ref": "#/$defs/booleanValue"
        }
      },
      "additionalProperties": false
    },
    "stack": {
      "type": "object",
      "description": "Statement input: {\"block\": …} with the first block inside; the rest follow with next. May be empty.",
      "properties": {
        "block": {
          "$ref": "#/$defs/statement"
        }
      },
      "additionalProperties": false
    },
    "var": {
      "type": "object",
      "description": "The variable.",
      "examples": [
        {
          "id": "score"
        }
      ],
      "properties": {
        "id": {
          "type": "string",
          "description": "The id of an entry of editorState.variables. Another id creates a variable with a made-up name."
        }
      }
    },
    "top": {
      "$ref": "#/$defs/block",
      "description": "A top-level block. Each script is a hat block; other top-level blocks never run.",
      "anyOf": [
        {
          "$ref": "#/$defs/clickHat"
        },
        {
          "$ref": "#/$defs/keyHat"
        },
        {
          "$ref": "#/$defs/statement"
        },
        {
          "$ref": "#/$defs/anyValue"
        }
      ],
      "properties": {
        "x": {
          "type": "number",
          "description": "Pixels from the left of the workspace. Keep scripts about 300 apart."
        },
        "y": {
          "type": "number",
          "description": "Pixels from the top of the workspace."
        }
      }
    },
    "clickHat": {
      "description": "Hat: runs SUBSTACK when the learner clicks Start, or the sprite. At most one of each.",
      "properties": {
        "type": {
          "enum": [
            "events:when_start_clicked",
            "events:when_sprite_clicked"
          ]
        },
        "inputs": {
          "properties": {
            "SUBSTACK": {
              "$ref": "#/$defs/stack"
            }
          },
          "additionalProperties": false
        },
        "next": false
      }
    },
    "keyHat": {
      "description": "Hat: runs SUBSTACK when the key KEY is pressed.",
      "properties": {
        "type": {
          "const": "events:when_key_pressed"
        },
        "fields": {
          "properties": {
            "KEY": {
              "type": "string",
              "pattern": "^(any| |Arrow(Up|Down|Left|Right)|[a-z0-9])$",
              "description": "\"any\", \" \" (space), an arrow key, a lowercase letter or a digit."
            }
          }
        },
        "inputs": {
          "properties": {
            "SUBSTACK": {
              "$ref": "#/$defs/stack"
            }
          },
          "additionalProperties": false
        },
        "next": false
      }
    },
    "wait": {
      "description": "Waits DURATION seconds.",
      "properties": {
        "type": {
          "const": "controls:wait"
        },
        "inputs": {
          "properties": {
            "DURATION": {
              "$ref": "#/$defs/num"
            }
          },
          "additionalProperties": false
        }
      }
    },
    "repeat": {
      "description": "Runs SUBSTACK TIMES times.",
      "properties": {
        "type": {
          "const": "controls:repeat"
        },
        "inputs": {
          "properties": {
            "TIMES": {
              "$ref": "#/$defs/num"
            },
            "SUBSTACK": {
              "$ref": "#/$defs/stack"
            }
          },
          "additionalProperties": false
        }
      }
    },
    "forever": {
      "description": "Runs SUBSTACK again and again.",
      "properties": {
        "type": {
          "const": "controls:forever"
        },
        "inputs": {
          "properties": {
            "SUBSTACK": {
              "$ref": "#/$defs/stack"
            }
          },
          "additionalProperties": false
        },
        "next": false
      }
    },
    "if": {
      "description": "Runs SUBSTACK if CONDITION is true.",
      "properties": {
        "type": {
          "const": "controls:if"
        },
        "inputs": {
          "properties": {
            "CONDITION": {
              "$ref": "#/$defs/bool"
            },
            "SUBSTACK": {
              "$ref": "#/$defs/stack"
            }
          },
          "additionalProperties": false
        }
      }
    },
    "ifElse": {
      "description": "Runs SUBSTACK if CONDITION is true, else SUBSTACK2.",
      "properties": {
        "type": {
          "const": "controls:if_else"
        },
        "inputs": {
          "properties": {
            "CONDITION": {
              "$ref": "#/$defs/bool"
            },
            "SUBSTACK": {
              "$ref": "#/$defs/stack"
            },
            "SUBSTACK2": {
              "$ref": "#/$defs/stack"
            }
          },
          "additionalProperties": false
        }
      }
    },
    "stop": {
      "description": "Stops all scripts.",
      "properties": {
        "type": {
          "const": "controls:stop"
        },
        "inputs": {
          "additionalProperties": false
        },
        "next": false
      }
    },
    "say": {
      "description": "Shows TEXT in a speech bubble until the next say; an empty text hides it.",
      "properties": {
        "type": {
          "const": "looks:say"
        },
        "inputs": {
          "properties": {
            "TEXT": {
              "$ref": "#/$defs/txt"
            }
          },
          "additionalProperties": false
        }
      }
    },
    "sayForSeconds": {
      "description": "Shows TEXT for SECONDS seconds.",
      "properties": {
        "type": {
          "const": "looks:say_for_seconds"
        },
        "inputs": {
          "properties": {
            "TEXT": {
              "$ref": "#/$defs/txt"
            },
            "SECONDS": {
              "$ref": "#/$defs/num"
            }
          },
          "additionalProperties": false
        }
      }
    },
    "setColor": {
      "description": "Shifts the sprite's hue by COLOR degrees from its own colors.",
      "properties": {
        "type": {
          "const": "looks:set_color"
        },
        "inputs": {
          "properties": {
            "COLOR": {
              "$ref": "#/$defs/num"
            }
          },
          "additionalProperties": false
        }
      }
    },
    "setBackgroundColor": {
      "description": "Sets the stage background.",
      "properties": {
        "type": {
          "const": "looks:set_background_color"
        },
        "fields": {
          "properties": {
            "COLOR": {
              "type": "string",
              "description": "\"#rrggbb\", lowercase; default \"#ffffff\"."
            }
          }
        },
        "inputs": {
          "additionalProperties": false
        }
      }
    },
    "move": {
      "description": "Moves the sprite STEPS pixels in its direction.",
      "properties": {
        "type": {
          "const": "motions:move"
        },
        "inputs": {
          "properties": {
            "STEPS": {
              "$ref": "#/$defs/num"
            }
          },
          "additionalProperties": false
        }
      }
    },
    "turn": {
      "description": "rotate turns the sprite DEGREES clockwise; set_rotation sets its direction (0 right, 90 down).",
      "properties": {
        "type": {
          "enum": [
            "motions:rotate",
            "motions:set_rotation"
          ]
        },
        "inputs": {
          "properties": {
            "DEGREES": {
              "$ref": "#/$defs/num"
            }
          },
          "additionalProperties": false
        }
      }
    },
    "setX": {
      "description": "Sets the sprite's x.",
      "properties": {
        "type": {
          "const": "motions:set_x"
        },
        "inputs": {
          "properties": {
            "X": {
              "$ref": "#/$defs/num"
            }
          },
          "additionalProperties": false
        }
      }
    },
    "setY": {
      "description": "Sets the sprite's y.",
      "properties": {
        "type": {
          "const": "motions:set_y"
        },
        "inputs": {
          "properties": {
            "Y": {
              "$ref": "#/$defs/num"
            }
          },
          "additionalProperties": false
        }
      }
    },
    "setXY": {
      "description": "Moves the sprite to (X, Y).",
      "properties": {
        "type": {
          "const": "motions:set_xy"
        },
        "inputs": {
          "properties": {
            "X": {
              "$ref": "#/$defs/num"
            },
            "Y": {
              "$ref": "#/$defs/num"
            }
          },
          "additionalProperties": false
        }
      }
    },
    "action": {
      "description": "reset_timer sets the timer to 0; stop_all_sounds stops every sound.",
      "properties": {
        "type": {
          "enum": [
            "sensing:reset_timer",
            "sounds:stop_all_sounds"
          ]
        },
        "inputs": {
          "additionalProperties": false
        }
      }
    },
    "playSound": {
      "description": "Plays a sound; play_until_done waits for its end.",
      "properties": {
        "type": {
          "enum": [
            "sounds:play",
            "sounds:play_until_done"
          ]
        },
        "fields": {
          "properties": {
            "SOUND_MENU": {
              "enum": [
                "pop",
                "success",
                "failure"
              ],
              "description": "The sound."
            }
          }
        },
        "inputs": {
          "additionalProperties": false
        }
      }
    },
    "setVariable": {
      "description": "Sets VAR to VALUE.",
      "properties": {
        "type": {
          "const": "variables_set"
        },
        "fields": {
          "properties": {
            "VAR": {
              "$ref": "#/$defs/var"
            }
          }
        },
        "inputs": {
          "properties": {
            "VALUE": {
              "$ref": "#/$defs/any"
            }
          },
          "additionalProperties": false
        }
      }
    },
    "plainNumber": {
      "description": "Number reporter: the sprite's x or y, or the seconds since Start or reset_timer.",
      "properties": {
        "type": {
          "enum": [
            "motions:get_x",
            "motions:get_y",
            "sensing:timer"
          ]
        },
        "inputs": {
          "additionalProperties": false
        },
        "next": false
      }
    },
    "arithmetic": {
      "description": "Number reporter: A + B, A − B, A × B, A ÷ B.",
      "properties": {
        "type": {
          "enum": [
            "operators:sum",
            "operators:subtract",
            "operators:multiply",
            "operators:divide"
          ]
        },
        "inputs": {
          "properties": {
            "A": {
              "$ref": "#/$defs/num"
            },
            "B": {
              "$ref": "#/$defs/num"
            }
          },
          "additionalProperties": false
        },
        "next": false
      }
    },
    "random": {
      "description": "Number reporter: a random whole number from FROM to TO, both included.",
      "properties": {
        "type": {
          "const": "operators:random"
        },
        "inputs": {
          "properties": {
            "FROM": {
              "$ref": "#/$defs/num"
            },
            "TO": {
              "$ref": "#/$defs/num"
            }
          },
          "additionalProperties": false
        },
        "next": false
      }
    },
    "absolute": {
      "description": "Number reporter: |VALUE|.",
      "properties": {
        "type": {
          "const": "operators:absolute"
        },
        "inputs": {
          "properties": {
            "VALUE": {
              "$ref": "#/$defs/num"
            }
          },
          "additionalProperties": false
        },
        "next": false
      }
    },
    "compare": {
      "description": "Boolean reporter: A < B, A > B, A = B.",
      "properties": {
        "type": {
          "enum": [
            "operators:smaller",
            "operators:greater",
            "operators:equal"
          ]
        },
        "inputs": {
          "properties": {
            "A": {
              "$ref": "#/$defs/num"
            },
            "B": {
              "$ref": "#/$defs/num"
            }
          },
          "additionalProperties": false
        },
        "next": false
      }
    },
    "logic": {
      "description": "Boolean reporter: A and B, A or B.",
      "properties": {
        "type": {
          "enum": [
            "operators:and",
            "operators:or"
          ]
        },
        "inputs": {
          "properties": {
            "A": {
              "$ref": "#/$defs/bool"
            },
            "B": {
              "$ref": "#/$defs/bool"
            }
          },
          "additionalProperties": false
        },
        "next": false
      }
    },
    "not": {
      "description": "Boolean reporter: not A.",
      "properties": {
        "type": {
          "const": "operators:not"
        },
        "inputs": {
          "properties": {
            "A": {
              "$ref": "#/$defs/bool"
            }
          },
          "additionalProperties": false
        },
        "next": false
      }
    },
    "join": {
      "description": "Text reporter: A and B joined.",
      "properties": {
        "type": {
          "const": "operators:join"
        },
        "inputs": {
          "properties": {
            "A": {
              "$ref": "#/$defs/txt"
            },
            "B": {
              "$ref": "#/$defs/txt"
            }
          },
          "additionalProperties": false
        },
        "next": false
      }
    },
    "getVariable": {
      "description": "Reporter: the value of VAR, 0 until set. Fits any value input, as a block, not a shadow.",
      "properties": {
        "type": {
          "const": "variables_get"
        },
        "fields": {
          "properties": {
            "VAR": {
              "$ref": "#/$defs/var"
            }
          }
        },
        "inputs": {
          "additionalProperties": false
        },
        "next": false
      }
    },
    "number": {
      "description": "A number, as a shadow.",
      "properties": {
        "type": {
          "const": "math:number"
        },
        "fields": {
          "properties": {
            "NUM": {
              "type": [
                "number",
                "string"
              ],
              "description": "The number; a numeric string also works."
            }
          }
        },
        "inputs": {
          "additionalProperties": false
        },
        "next": false
      }
    },
    "text": {
      "description": "A text, as a shadow.",
      "properties": {
        "type": {
          "const": "text:string"
        },
        "fields": {
          "properties": {
            "TEXT": {
              "type": "string",
              "description": "The text."
            }
          }
        },
        "inputs": {
          "additionalProperties": false
        },
        "next": false
      }
    },
    "statement": {
      "$ref": "#/$defs/block",
      "description": "A block that stacks, after next or in a SUBSTACK.",
      "anyOf": [
        {
          "$ref": "#/$defs/wait"
        },
        {
          "$ref": "#/$defs/repeat"
        },
        {
          "$ref": "#/$defs/forever"
        },
        {
          "$ref": "#/$defs/if"
        },
        {
          "$ref": "#/$defs/ifElse"
        },
        {
          "$ref": "#/$defs/stop"
        },
        {
          "$ref": "#/$defs/say"
        },
        {
          "$ref": "#/$defs/sayForSeconds"
        },
        {
          "$ref": "#/$defs/setColor"
        },
        {
          "$ref": "#/$defs/setBackgroundColor"
        },
        {
          "$ref": "#/$defs/move"
        },
        {
          "$ref": "#/$defs/turn"
        },
        {
          "$ref": "#/$defs/setX"
        },
        {
          "$ref": "#/$defs/setY"
        },
        {
          "$ref": "#/$defs/setXY"
        },
        {
          "$ref": "#/$defs/action"
        },
        {
          "$ref": "#/$defs/playSound"
        },
        {
          "$ref": "#/$defs/setVariable"
        }
      ]
    },
    "numberValue": {
      "$ref": "#/$defs/block",
      "description": "Fits a number input.",
      "anyOf": [
        {
          "$ref": "#/$defs/plainNumber"
        },
        {
          "$ref": "#/$defs/arithmetic"
        },
        {
          "$ref": "#/$defs/random"
        },
        {
          "$ref": "#/$defs/absolute"
        },
        {
          "$ref": "#/$defs/getVariable"
        },
        {
          "$ref": "#/$defs/number"
        }
      ]
    },
    "booleanValue": {
      "$ref": "#/$defs/block",
      "description": "Fits a condition.",
      "anyOf": [
        {
          "$ref": "#/$defs/compare"
        },
        {
          "$ref": "#/$defs/logic"
        },
        {
          "$ref": "#/$defs/not"
        },
        {
          "$ref": "#/$defs/getVariable"
        }
      ]
    },
    "textValue": {
      "description": "Fits a text input.",
      "anyOf": [
        {
          "$ref": "#/$defs/numberValue"
        },
        {
          "$ref": "#/$defs/join"
        },
        {
          "$ref": "#/$defs/text"
        }
      ]
    },
    "anyValue": {
      "description": "Any reporter.",
      "anyOf": [
        {
          "$ref": "#/$defs/textValue"
        },
        {
          "$ref": "#/$defs/booleanValue"
        }
      ]
    }
  }
}
```

</details>

**Signals:**
- `running` (boolean): True while any script of the program runs; false when all have ended or were stopped.
- `code` (string): The program as readable JavaScript, one function per hat block; empty while the program has no hat block.

**Properties:**
- `usableBlocks`: The block ids the toolbox offers, kept as `usableBlocks` in the data block. Setting it drops ids the stage does not offer; null offers every block.
- `options`: Drawer controls for WebWriter: the read-only switch and a tree of the blocks the stage offers, built per instance because it depends on the stage.

**Events:**
- `optionschange`: The blocks the stage offers are known, or the language changed.

**CSS parts:**
- `application`: The split view that holds the editor and the stage.
- `editor`: The block editor.
- `stage`: The stage that shows the result.
- `code`: The generated program, shown on paper.

**CSS properties:**
- `--ww-text-color`: Text color of the widget frame (WebWriter theme); inherits by default.
- `--ww-font-family`: Font of the widget frame (WebWriter theme); inherits by default.

**Methods:**
- `exportJavaScript()`: The readable program as a JavaScript file; null while there are no blocks.
- `exportJson()`: The workspace and the toolbox selection as a JSON file.
- `toPre()`: A `pre` element with the readable program; null while there are no blocks.
- `importJson(file)`: Checks a whole file in the data block's format, as `exportJson` writes it, then returns the function that replaces the program. Throws for invalid JSON, a missing `editorState` or unknown block types.
- `clearProgram()`: Removes all blocks; the toolbox selection stays.

**Editing config:** `label: Block Based Code` · `importFormats: application/json` · `exportFormats: text/javascript, application/json`

## Examples
Markup from the package's snippets: the most complete example of each widget variant, and one from each snippet. `…` marks a data URL shortened to its media type. Copy the structure and attribute encoding, then replace the content.

<details>
<summary>Bouncing Dvd: <code>&lt;webwriter-block-based-code&gt;</code></summary>

```html
<webwriter-block-based-code stage-type="canvas"><script type="application/json" slot="data">{"usableBlocks":["events:when_start_clicked","controls:forever","controls:if","controls:if_else","controls:repeat","controls:stop","controls:wait","looks:set_color","motions:get_x","motions:get_y","motions:move","motions:rotate","motions:set_rotation","motions:set_x","motions:set_xy","motions:set_y","operators:absolute","operators:and","operators:divide","operators:equal","operators:greater","operators:multiply","operators:not","operators:or","operators:smaller","operators:subtract","operators:sum","variables"],"editorState":{"blocks":{"languageVersion":0,"blocks":[{"type":"events:when_start_clicked","id":"b1","x":310,"y":-129,"inputs":{"SUBSTACK":{"block":{"type":"motions:set_xy","id":"b2","inputs":{"X":{"shadow":{"type":"math:number","id":"b3","fields":{"NUM":400}}},"Y":{"shadow":{"type":"math:number","id":"b4","fields":{"NUM":300}}}},"next":{"block":{"type":"variables_set","id":"b5","fields":{"VAR":{"id":"color"}},"inputs":{"VALUE":{"shadow":{"type":"math:number","id":"b6","fields":{"NUM":0}}}},"next":{"block":{"type":"variables_set","id":"b7","fields":{"VAR":{"id":"xSpeed"}},"inputs":{"VALUE":{"shadow":{"type":"math:number","id":"b8","fields":{"NUM":10}}}},"next":{"block":{"type":"variables_set","id":"b9","fields":{"VAR":{"id":"ySpeed"}},"inputs":{"VALUE":{"shadow":{"type":"math:number","id":"b10","fields":{"NUM":10}}}},"next":{"block":{"type":"controls:forever","id":"b11","inputs":{"SUBSTACK":{"block":{"type":"motions:set_xy","id":"b12","inputs":{"X":{"shadow":{"type":"math:number","id":"b13","fields":{"NUM":0}},"block":{"type":"operators:sum","id":"b14","inputs":{"A":{"shadow":{"type":"math:number","id":"b15","fields":{"NUM":0}},"block":{"type":"motions:get_x","id":"b16"}},"B":{"shadow":{"type":"math:number","id":"b17","fields":{"NUM":0}},"block":{"type":"variables_get","id":"b18","fields":{"VAR":{"id":"xSpeed"}}}}}}},"Y":{"shadow":{"type":"math:number","id":"b19","fields":{"NUM":0}},"block":{"type":"operators:sum","id":"b20","inputs":{"A":{"shadow":{"type":"math:number","id":"b21","fields":{"NUM":0}},"block":{"type":"motions:get_y","id":"b22"}},"B":{"shadow":{"type":"math:number","id":"b23","fields":{"NUM":0}},"block":{"type":"variables_get","id":"b24","fields":{"VAR":{"id":"ySpeed"}}}}}}}},"next":{"block":{"type":"controls:if","id":"b25","inputs":{"CONDITION":{"block":{"type":"operators:or","id":"b26","inputs":{"A":{"block":{"type":"operators:greater","id":"b27","inputs":{"A":{"shadow":{"type":"math:number","id":"b28","fields":{"NUM":0}},"block":{"type":"motions:get_x","id":"b29"}},"B":{"shadow":{"type":"math:number","id":"b30","fields":{"NUM":800}}}}}},"B":{"block":{"type":"operators:smaller","id":"b31","inputs":{"A":{"shadow":{"type":"math:number","id":"b32","fields":{"NUM":0}},"block":{"type":"motions:get_x","id":"b33"}},"B":{"shadow":{"type":"math:number","id":"b34","fields":{"NUM":0}}}}}}}}},"SUBSTACK":{"block":{"type":"variables_set","id":"b35","fields":{"VAR":{"id":"xSpeed"}},"inputs":{"VALUE":{"block":{"type":"operators:subtract","id":"b36","inputs":{"A":{"shadow":{"type":"math:number","id":"b37","fields":{"NUM":0}}},"B":{"shadow":{"type":"math:number","id":"b38","fields":{"NUM":0}},"block":{"type":"variables_get","id":"b39","fields":{"VAR":{"id":"xSpeed"}}}}}}}},"next":{"block":{"type":"variables_set","id":"b40","fields":{"VAR":{"id":"color"}},"inputs":{"VALUE":{"block":{"type":"operators:sum","id":"b41","inputs":{"A":{"shadow":{"type":"math:number","id":"b42","fields":{"NUM":0}},"block":{"type":"variables_get","id":"b43","fields":{"VAR":{"id":"color"}}}},"B":{"shadow":{"type":"math:number","id":"b44","fields":{"NUM":20}}}}}}}}}}}},"next":{"block":{"type":"controls:if","id":"b45","inputs":{"CONDITION":{"block":{"type":"operators:or","id":"b46","inputs":{"A":{"block":{"type":"operators:greater","id":"b47","inputs":{"A":{"shadow":{"type":"math:number","id":"b48","fields":{"NUM":0}},"block":{"type":"motions:get_y","id":"b49"}},"B":{"shadow":{"type":"math:number","id":"b50","fields":{"NUM":600}}}}}},"B":{"block":{"type":"operators:smaller","id":"b51","inputs":{"A":{"shadow":{"type":"math:number","id":"b52","fields":{"NUM":0}},"block":{"type":"motions:get_y","id":"b53"}},"B":{"shadow":{"type":"math:number","id":"b54","fields":{"NUM":0}}}}}}}}},"SUBSTACK":{"block":{"type":"variables_set","id":"b55","fields":{"VAR":{"id":"ySpeed"}},"inputs":{"VALUE":{"block":{"type":"operators:subtract","id":"b56","inputs":{"A":{"shadow":{"type":"math:number","id":"b57","fields":{"NUM":0}}},"B":{"shadow":{"type":"math:number","id":"b58","fields":{"NUM":0}},"block":{"type":"variables_get","id":"b59","fields":{"VAR":{"id":"ySpeed"}}}}}}}},"next":{"block":{"type":"variables_set","id":"b60","fields":{"VAR":{"id":"color"}},"inputs":{"VALUE":{"block":{"type":"operators:sum","id":"b61","inputs":{"A":{"shadow":{"type":"math:number","id":"b62","fields":{"NUM":0}},"block":{"type":"variables_get","id":"b63","fields":{"VAR":{"id":"color"}}}},"B":{"shadow":{"type":"math:number","id":"b64","fields":{"NUM":20}}}}}}}}}}}},"next":{"block":{"type":"looks:set_color","id":"b65","inputs":{"COLOR":{"shadow":{"type":"math:number","id":"b66","fields":{"NUM":0}},"block":{"type":"variables_get","id":"b67","fields":{"VAR":{"id":"color"}}}}}}}}}}}}}}}}}}}}}}}}}}]},"variables":[{"name":"xSpeed","id":"xSpeed"},{"name":"ySpeed","id":"ySpeed"},{"name":"color","id":"color"}]}}</script></webwriter-block-based-code>
```

</details>

## Snippets
Examples and templates that WebWriter inserts as they are: Bouncing Dvd (`@webwriter/block-based-code/snippets/bouncing-dvd.html`).

*Attributes configure a widget in HTML; properties, methods and events are its JavaScript API. Signals are values a widget publishes; a widget with an id publishes them as `#id[signal]`, which another widget's effect attribute reads. Editing config describes how [WebWriter](https://webwriter.app) treats the widget.*
<!-- webwriter:reference:end -->

---
*Generated with @webwriter/build@1.16.0*
