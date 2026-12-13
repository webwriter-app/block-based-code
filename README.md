<!-- webwriter:metadata:start -->
# Block-Based Code (`@webwriter/block-based-code@3.0.0`)
[License: MIT](LICENSE) · Version 3.0.0 · `npm install @webwriter/block-based-code`

Build programs with visual blocks and run them in the browser.
<!-- webwriter:metadata:end -->

<!-- webwriter:manual:start -->
Learners build Scratch 3 programs: the stage and its sprites, with costumes and sounds, all of Scratch's block categories (Motion, Looks, Sound, Events, Control, Sensing, Operators, Variables and lists, My Blocks) and the Pen and Music extensions. The green flag, Stop, broadcasts, clones, timers, sensing and sound work as in Scratch. Offer only the blocks the task needs, and add `read-only` for a demonstration that learners run but cannot change. Programs are not checked automatically.

### The data block

The widget keeps the whole project, a Scratch 3 file (`.sb3`) as a data URL, in its data block, together with the blocks the toolbox offers (`…` marks the shortened base64 text):

```html
<webwriter-block-based-code>
  <script type="application/json" slot="data">{"project": "data:application/x.scratch.sb3;base64,UEsDBBQ…", "usableBlocks": ["event_whenflagclicked", "motion_movesteps", "variables"]}</script>
</webwriter-block-based-code>
```

- `project`: the `.sb3` file as a base64 data URL, up to 10 MB. The text of a `project.json` (as a data URL or as an object) also works; costumes and sounds it names are then missing and replaced by placeholders, with a note. Scratch 2 (`.sb2`) and Scratch 1 projects are not read; open them in Scratch 3 and save them again.
- `usableBlocks` (optional): Scratch opcodes such as `motion_movesteps`, plus `variables`, `lists` and `myBlocks` for those parts of the Variables and My Blocks categories, and `pen` and `music` for the extensions learners may add. Without it every block is offered. Blocks a project already uses stay in its scripts.

Without a `project` the stage shows the widget's bunny and no scripts. The widget writes the project back, as a `.sb3` data URL, about 1.5 s after a change in the editor (scripts, sprites, costumes, sounds, sprite settings); loading or running a project never writes it. A project that cannot be read (not a Scratch 3 file, larger than 10 MB, damaged, or with an extension the widget cannot run) is not shown: a notice says why, and the data block stays as it is. "Load Scratch project (.sb3)" in the widget's actions, or dropping an `.sb3` file into WebWriter, replaces the project; it exports as `.sb3` and as JSON in the data block's format.

### Offline and privacy

Everything the widget needs is in its bundle; it loads nothing from scratch.mit.edu or any other host: no asset or project server, no cloud variables, no extension code from URLs. Costumes, sounds and fonts come from the project file. Text to Speech and Translate need a Scratch server and are turned off: their blocks do nothing (Translate reports an empty text), and a note under the stage says so. Video Sensing loads without the camera, and the microphone stays off (loudness reads -1). Hardware extensions (micro:bit, LEGO, Go Direct) cannot connect. Projects with other extensions are refused with a note naming the extension.

The widget needs no `unsafe-eval` in a content security policy; it uses data and blob URLs for images, sounds, fonts and icons (`img-src` and `media-src` with `data:` and `blob:`, `font-src` and `connect-src` with `data:`) and inline styles. Under such a policy the browser reports one refused `new Function("return this")`: webpack's global shim in the bundled scratch-storage tries it, catches the refusal and uses `window`.

### What is not supported

- No paint editor and no sound editor: costumes are added from image files (SVG, PNG, JPEG; other images become PNG) and sounds from WAV or MP3 files, renamed and deleted; drawing and recording are not possible.
- No sprite or sound library; new sprites start with the bunny costume. Sprites can be uploaded as `.sprite3` files.
- Monitors are shown, including sliders and lists, but cannot be dragged on the stage or switched between their modes in the widget; Scratch's monitor settings in the project are kept.
- No cloud variables, no username (it reports an empty text), no Scratch account features, no turbo mode.
- The other Scratch extensions (Text to Speech, Translate, Video Sensing, hardware) load only as described above.

### Programs of the earlier block set

Documents of version 2, whose data block has `editorState` (Blockly's format, one bunny on an 800×600 canvas) and no `project`, open with that block set as before and keep working. The action "Convert to Scratch project" turns such a program into a Scratch project: the scripts become Scratch blocks, positions and distances are converted to Scratch's 480×360 stage, background colours become backdrops, and the three sounds become sounds of the bunny. The toolbox selection carries over: afterwards `usableBlocks` lists the matching Scratch blocks.

Such programs can still be written by hand. Blockly's format nests each block inside the block before it or around it, so write the data block indented like this minimal start script, with each closing brace under the line that opened it; one brace too many or too few makes the widget ignore the whole block. A further block of the script goes into the `next` of the last one. The stage of the earlier block set is 800×600 pixels, origin top left, y downward.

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

Third-party components and their licences are listed in [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md). Scratch is a project of the Scratch Foundation; this widget is not affiliated with it.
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

A Scratch 3 programming activity: learners snap Scratch blocks into scripts for a stage and its sprites, with
costumes, sounds, events, broadcasts, clones and the Pen and Music extensions, and run them with the green flag.
Use it for tasks with a visible result: a program to complete, a bug to fix, a worked example to change.

Its content is one data block with a whole Scratch 3 project (`.sb3`) as a data URL and, optionally, the blocks
the toolbox offers. Without a project the stage shows one sprite and no scripts. The project runs offline: the
widget loads nothing from any server. A project that cannot be read is not shown; a notice says why, and the
data block stays as it is.

Documents of the earlier block set (version 2: `editorState` with blocks for one bunny on an 800×600 canvas)
still open with that block set; the action "Convert to Scratch project" turns them into Scratch projects.

The editor and the stage sit side by side, stacked below 560px of width. On paper the scripts in view and the
current picture of the stage are printed. The project exports as `.sb3` and as JSON in the data block's format,
and imports from both.

| Name (Attribute Name) | Type | Description | Default |
| :-- | :-- | :-- | :-- |
| `readOnly` (`read-only`) | `boolean` | Boolean; present locks the program for learners: no toolbox, and blocks, sprites, costumes and sounds cannot be added, moved, edited or deleted, but the stage still works: the green flag, Stop, sprite clicks and keys. Absent (the default), learners change it freely. Authors can always edit it in WebWriter. | `false` |
| `stageType` (`stage-type`) | `"canvas"` | What a program of the earlier block set controls. `canvas`, the default and only value: an 800×600 stage with one bunny sprite. Scratch projects ignore it. | `"canvas"` |

**Data block:** The Scratch 3 project as a data URL and the blocks the toolbox offers; or a program of the earlier block set.

<details>
<summary>JSON Schema</summary>

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://cdn.jsdelivr.net/npm/@webwriter/block-based-code@3/schemas/program.schema.json",
  "title": "Block program",
  "description": "The content of a <webwriter-block-based-code>: a Scratch 3 project and the blocks the toolbox offers. Without `project` (and without `editorState`) the widget shows a stage with one sprite and no scripts; text that is not valid JSON is shown the same way and is never overwritten. A data block with `editorState` and without `project` is a program of the earlier block set (version 2): an 800×600 stage, origin top left, y downward, with one 100×100 sprite that starts at (400, 300) facing right (direction 0); such programs keep working and can be converted to Scratch.",
  "type": "object",
  "properties": {
    "project": {
      "description": "The whole Scratch 3 project: a data URL of the .sb3 file (`data:application/x.scratch.sb3;base64,…`, at most 10 MB), the form the widget writes; or the text of its project.json as a data URL (`data:application/json;base64,…`) or as an object, whose costumes and sounds are then missing and shown as placeholders. Scratch 2 (.sb2) and Scratch 1 projects are not read. The widget rewrites it after each change in the editor, as a .sb3 data URL; it never writes it when a project only loads or runs. A value it cannot read is kept as it is and a notice is shown instead of the editor.",
      "oneOf": [
        {
          "type": "string",
          "pattern": "^data:[^,]*,"
        },
        {
          "type": "object",
          "required": [
            "targets"
          ],
          "properties": {
            "targets": {
              "type": "array",
              "minItems": 1
            },
            "meta": {
              "type": "object"
            }
          }
        }
      ]
    },
    "usableBlocks": {
      "type": "array",
      "description": "The blocks the toolbox offers. For Scratch projects: block opcodes as Scratch names them (such as \"motion_movesteps\"), \"variables\" and \"lists\" for the blocks of the Variables category, \"myBlocks\" for My Blocks, and \"pen\" and \"music\" for the extensions the learner may add. For programs of the earlier block set: its ids (such as \"motions:move\"); categories appear in the order of their first id, \"variables\" (set and get blocks) always comes last, and converting the program to Scratch turns them into the matching opcodes. Include the hats the task needs, or a deleted one cannot be rebuilt. Without the key every block is offered; [] offers none. Blocks a project already uses stay in its scripts either way.",
      "items": {
        "anyOf": [
          {
            "description": "A Scratch toolbox entry.",
            "enum": [
              "motion_movesteps",
              "motion_turnright",
              "motion_turnleft",
              "motion_goto",
              "motion_gotoxy",
              "motion_glideto",
              "motion_glidesecstoxy",
              "motion_pointindirection",
              "motion_pointtowards",
              "motion_changexby",
              "motion_setx",
              "motion_changeyby",
              "motion_sety",
              "motion_ifonedgebounce",
              "motion_setrotationstyle",
              "motion_xposition",
              "motion_yposition",
              "motion_direction",
              "looks_sayforsecs",
              "looks_say",
              "looks_thinkforsecs",
              "looks_think",
              "looks_switchcostumeto",
              "looks_nextcostume",
              "looks_switchbackdropto",
              "looks_switchbackdroptoandwait",
              "looks_nextbackdrop",
              "looks_changesizeby",
              "looks_setsizeto",
              "looks_changeeffectby",
              "looks_seteffectto",
              "looks_cleargraphiceffects",
              "looks_show",
              "looks_hide",
              "looks_gotofrontback",
              "looks_goforwardbackwardlayers",
              "looks_costumenumbername",
              "looks_backdropnumbername",
              "looks_size",
              "sound_playuntildone",
              "sound_play",
              "sound_stopallsounds",
              "sound_changeeffectby",
              "sound_seteffectto",
              "sound_cleareffects",
              "sound_changevolumeby",
              "sound_setvolumeto",
              "sound_volume",
              "event_whenflagclicked",
              "event_whenkeypressed",
              "event_whenthisspriteclicked",
              "event_whenstageclicked",
              "event_whenbackdropswitchesto",
              "event_whengreaterthan",
              "event_whenbroadcastreceived",
              "event_broadcast",
              "event_broadcastandwait",
              "control_wait",
              "control_repeat",
              "control_forever",
              "control_if",
              "control_if_else",
              "control_wait_until",
              "control_repeat_until",
              "control_stop",
              "control_start_as_clone",
              "control_create_clone_of",
              "control_delete_this_clone",
              "sensing_touchingobject",
              "sensing_touchingcolor",
              "sensing_coloristouchingcolor",
              "sensing_distanceto",
              "sensing_askandwait",
              "sensing_answer",
              "sensing_keypressed",
              "sensing_mousedown",
              "sensing_mousex",
              "sensing_mousey",
              "sensing_setdragmode",
              "sensing_loudness",
              "sensing_timer",
              "sensing_resettimer",
              "sensing_of",
              "sensing_current",
              "sensing_dayssince2000",
              "sensing_username",
              "operator_add",
              "operator_subtract",
              "operator_multiply",
              "operator_divide",
              "operator_random",
              "operator_gt",
              "operator_lt",
              "operator_equals",
              "operator_and",
              "operator_or",
              "operator_not",
              "operator_join",
              "operator_letter_of",
              "operator_length",
              "operator_contains",
              "operator_mod",
              "operator_round",
              "operator_mathop",
              "variables",
              "lists",
              "myBlocks",
              "pen",
              "music"
            ]
          },
          {
            "description": "A block of the earlier block set (version 2).",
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
        ]
      }
    },
    "editorState": {
      "type": "object",
      "description": "A program of the earlier block set (version 2), in Blockly's JSON workspace format, where each block nests inside the block before it or around it. Only read when `project` is absent; new widgets write `project` instead. Write it indented, one level per line, so that each closing brace sits under the line that opened it: one brace too many or too few makes the whole data block unreadable. The widget writes it back on every change.",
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
- `code` (string): The program as readable JavaScript, one function per hat block (earlier block set only); empty otherwise.

**Properties:**
- `usableBlocks`: The block ids the toolbox offers, kept as `usableBlocks` in the data block. Setting it drops ids the block set does not offer; null offers every block.
- `mode`: The block set of the data block; null until it is known.
- `options`: Drawer controls for WebWriter: the read-only switch and a tree of the blocks the block set offers.

**Events:**
- `optionschange`: The blocks the toolbox can offer are known, or the language changed.

**CSS parts:**
- `application`: The split view that holds the editor and the stage (earlier block set).
- `editor`: The block editor (earlier block set).
- `stage`: The stage that shows the result (earlier block set).
- `project`: The Scratch editor with its stage.
- `code`: The generated program, shown on paper (earlier block set).

**CSS properties:**
- `--ww-text-color`: Text color of the widget frame (WebWriter theme); inherits by default.
- `--ww-font-family`: Font of the widget frame (WebWriter theme); inherits by default.

**Methods:**
- `exportJavaScript()`: The readable program as a JavaScript file (earlier block set); null while there are no blocks or for Scratch projects.
- `exportJson()`: The data block's content as a JSON file; for a Scratch project once the project is saved.
- `exportProject()`: The project as a Scratch 3 file; a program of the earlier block set is converted first.
- `toPre()`: A `pre` element with the readable program (earlier block set); null while there are no blocks or for Scratch projects.
- `importProject(file)`: Checks a `.sb3` file, then returns the function that makes it the widget's project. Throws for files that are not Scratch 3 projects. The blocks the toolbox offers stay as they are.
- `loadProject(files)`: The action "Load Scratch project": replaces the project with a `.sb3` file.
- `importJson(file)`: Checks a whole file in the data block's format, as `exportJson` writes it, then returns the function that replaces the program. Throws for invalid JSON, a missing program or unknown block types. A program of the earlier block set imported into a Scratch project is converted to Scratch.
- `clearProgram()`: Removes all blocks; sprites, costumes, sounds and the toolbox selection stay.
- `convertToScratch()`: The action "Convert to Scratch project": turns a program of the earlier block set into a Scratch 3 project.

**Editing config:** `label: Block-Based Code` · `importFormats: application/json, application/x.scratch.sb3, .sb3` · `exportFormats: text/javascript, application/json, application/x.scratch.sb3`

## Examples
Markup from the package's snippets: the most complete example of each widget variant, and one from each snippet. `…` marks a data URL shortened to its media type. Copy the structure and attribute encoding, then replace the content.

<details>
<summary>Bouncing DVD Logo: <code>&lt;webwriter-block-based-code&gt;</code></summary>

```html
<webwriter-block-based-code stage-type="canvas"><script type="application/json" slot="data">{"usableBlocks":["events:when_start_clicked","controls:forever","controls:if","controls:if_else","controls:repeat","controls:stop","controls:wait","looks:set_color","motions:get_x","motions:get_y","motions:move","motions:rotate","motions:set_rotation","motions:set_x","motions:set_xy","motions:set_y","operators:absolute","operators:and","operators:divide","operators:equal","operators:greater","operators:multiply","operators:not","operators:or","operators:smaller","operators:subtract","operators:sum","variables"],"editorState":{"blocks":{"languageVersion":0,"blocks":[{"type":"events:when_start_clicked","id":"b1","x":310,"y":-129,"inputs":{"SUBSTACK":{"block":{"type":"motions:set_xy","id":"b2","inputs":{"X":{"shadow":{"type":"math:number","id":"b3","fields":{"NUM":400}}},"Y":{"shadow":{"type":"math:number","id":"b4","fields":{"NUM":300}}}},"next":{"block":{"type":"variables_set","id":"b5","fields":{"VAR":{"id":"color"}},"inputs":{"VALUE":{"shadow":{"type":"math:number","id":"b6","fields":{"NUM":0}}}},"next":{"block":{"type":"variables_set","id":"b7","fields":{"VAR":{"id":"xSpeed"}},"inputs":{"VALUE":{"shadow":{"type":"math:number","id":"b8","fields":{"NUM":10}}}},"next":{"block":{"type":"variables_set","id":"b9","fields":{"VAR":{"id":"ySpeed"}},"inputs":{"VALUE":{"shadow":{"type":"math:number","id":"b10","fields":{"NUM":10}}}},"next":{"block":{"type":"controls:forever","id":"b11","inputs":{"SUBSTACK":{"block":{"type":"motions:set_xy","id":"b12","inputs":{"X":{"shadow":{"type":"math:number","id":"b13","fields":{"NUM":0}},"block":{"type":"operators:sum","id":"b14","inputs":{"A":{"shadow":{"type":"math:number","id":"b15","fields":{"NUM":0}},"block":{"type":"motions:get_x","id":"b16"}},"B":{"shadow":{"type":"math:number","id":"b17","fields":{"NUM":0}},"block":{"type":"variables_get","id":"b18","fields":{"VAR":{"id":"xSpeed"}}}}}}},"Y":{"shadow":{"type":"math:number","id":"b19","fields":{"NUM":0}},"block":{"type":"operators:sum","id":"b20","inputs":{"A":{"shadow":{"type":"math:number","id":"b21","fields":{"NUM":0}},"block":{"type":"motions:get_y","id":"b22"}},"B":{"shadow":{"type":"math:number","id":"b23","fields":{"NUM":0}},"block":{"type":"variables_get","id":"b24","fields":{"VAR":{"id":"ySpeed"}}}}}}}},"next":{"block":{"type":"controls:if","id":"b25","inputs":{"CONDITION":{"block":{"type":"operators:or","id":"b26","inputs":{"A":{"block":{"type":"operators:greater","id":"b27","inputs":{"A":{"shadow":{"type":"math:number","id":"b28","fields":{"NUM":0}},"block":{"type":"motions:get_x","id":"b29"}},"B":{"shadow":{"type":"math:number","id":"b30","fields":{"NUM":800}}}}}},"B":{"block":{"type":"operators:smaller","id":"b31","inputs":{"A":{"shadow":{"type":"math:number","id":"b32","fields":{"NUM":0}},"block":{"type":"motions:get_x","id":"b33"}},"B":{"shadow":{"type":"math:number","id":"b34","fields":{"NUM":0}}}}}}}}},"SUBSTACK":{"block":{"type":"variables_set","id":"b35","fields":{"VAR":{"id":"xSpeed"}},"inputs":{"VALUE":{"block":{"type":"operators:subtract","id":"b36","inputs":{"A":{"shadow":{"type":"math:number","id":"b37","fields":{"NUM":0}}},"B":{"shadow":{"type":"math:number","id":"b38","fields":{"NUM":0}},"block":{"type":"variables_get","id":"b39","fields":{"VAR":{"id":"xSpeed"}}}}}}}},"next":{"block":{"type":"variables_set","id":"b40","fields":{"VAR":{"id":"color"}},"inputs":{"VALUE":{"block":{"type":"operators:sum","id":"b41","inputs":{"A":{"shadow":{"type":"math:number","id":"b42","fields":{"NUM":0}},"block":{"type":"variables_get","id":"b43","fields":{"VAR":{"id":"color"}}}},"B":{"shadow":{"type":"math:number","id":"b44","fields":{"NUM":20}}}}}}}}}}}},"next":{"block":{"type":"controls:if","id":"b45","inputs":{"CONDITION":{"block":{"type":"operators:or","id":"b46","inputs":{"A":{"block":{"type":"operators:greater","id":"b47","inputs":{"A":{"shadow":{"type":"math:number","id":"b48","fields":{"NUM":0}},"block":{"type":"motions:get_y","id":"b49"}},"B":{"shadow":{"type":"math:number","id":"b50","fields":{"NUM":600}}}}}},"B":{"block":{"type":"operators:smaller","id":"b51","inputs":{"A":{"shadow":{"type":"math:number","id":"b52","fields":{"NUM":0}},"block":{"type":"motions:get_y","id":"b53"}},"B":{"shadow":{"type":"math:number","id":"b54","fields":{"NUM":0}}}}}}}}},"SUBSTACK":{"block":{"type":"variables_set","id":"b55","fields":{"VAR":{"id":"ySpeed"}},"inputs":{"VALUE":{"block":{"type":"operators:subtract","id":"b56","inputs":{"A":{"shadow":{"type":"math:number","id":"b57","fields":{"NUM":0}}},"B":{"shadow":{"type":"math:number","id":"b58","fields":{"NUM":0}},"block":{"type":"variables_get","id":"b59","fields":{"VAR":{"id":"ySpeed"}}}}}}}},"next":{"block":{"type":"variables_set","id":"b60","fields":{"VAR":{"id":"color"}},"inputs":{"VALUE":{"block":{"type":"operators:sum","id":"b61","inputs":{"A":{"shadow":{"type":"math:number","id":"b62","fields":{"NUM":0}},"block":{"type":"variables_get","id":"b63","fields":{"VAR":{"id":"color"}}}},"B":{"shadow":{"type":"math:number","id":"b64","fields":{"NUM":20}}}}}}}}}}}},"next":{"block":{"type":"looks:set_color","id":"b65","inputs":{"COLOR":{"shadow":{"type":"math:number","id":"b66","fields":{"NUM":0}},"block":{"type":"variables_get","id":"b67","fields":{"VAR":{"id":"color"}}}}}}}}}}}}}}}}}}}}}}}}}}]},"variables":[{"name":"xSpeed","id":"xSpeed"},{"name":"ySpeed","id":"ySpeed"},{"name":"color","id":"color"}]}}</script></webwriter-block-based-code>
```

</details>

## Snippets
Examples and templates that WebWriter inserts as they are: Bouncing DVD Logo (`@webwriter/block-based-code/snippets/bouncing-dvd.html`).

*Attributes configure a widget in HTML; properties, methods and events are its JavaScript API. Signals are values a widget publishes; a widget with an id publishes them as `#id[signal]`, which another widget's effect attribute reads. Editing config describes how [WebWriter](https://webwriter.app) treats the widget.*
<!-- webwriter:reference:end -->

---
*Generated with @webwriter/build@1.16.0*
