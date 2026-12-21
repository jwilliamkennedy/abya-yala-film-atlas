// ../../beta/entry/schema.json
var schema_default = {
  version: 3,
  about: `The kinds of entry the entry area takes, and the words each list allows. Read by the page (entry.js), the Worker and the apply step. Field names are the Queue's own columns (atlas/DATA.md), except those marked virtual. The lists are copied from atlas/master/lists by tools/make_schema.py. "records" names the sections of a record's sheet by kind; a field marked owners_only is shown to and taken from owners only; "owner_columns" are CSV columns the Worker gives to owners only.`,
  limits: {
    text: 600,
    textarea: 5e3,
    note: 1e3
  },
  patterns: {
    url: "^https?://(?:[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?\\.)+[A-Za-z]{2,}(?::\\d{1,5})?(?:[/?#]\\S*)?$",
    year: "^\\d{4}$",
    minutes: "^\\d{1,4}$",
    detail: "^[^|]+ \\| [ABCD] \\| \\d{4}-\\d{2}-\\d{2}$",
    land_entry: "^[^\\[\\]]+ \\[(LAND-\\d+|LAND-ICA-[A-Z0-9-]+|NAME-\\d{3}|SA50-COMMUNITY-[0-9a-f]+|SAB2-COMMUNITY-[0-9a-f]+|REFERENCE-\\d{8}-[A-Z0-9-]+)\\]$",
    filmmaker_id: "^DIR-\\d{4,}$",
    film_id: "^FILM-\\d{4,}$",
    coordinate: "^-?\\d{1,3}(\\.\\d{1,7})?$",
    land_new_id: "^LAND-ICA-[A-Z0-9]+(-[A-Z0-9]+)*$",
    land_id: "^(LAND-\\d+|LAND-ICA-[A-Z0-9-]+|NAME-\\d{3}|SA50-COMMUNITY-[0-9a-f]+|SAB2-COMMUNITY-[0-9a-f]+|REFERENCE-\\d{8}-[A-Z0-9-]+)$"
  },
  clear: "[clear]",
  no_clear: [
    "entity",
    "kind",
    "land_id",
    "name",
    "shown",
    "title"
  ],
  hold: {
    why: 'Held for John: the Queue keeps it as "needs more" with a note for him, and nothing goes on the beta until he decides.',
    minor_field: "may_be_minor",
    bases: [
      "Heritage or descent"
    ],
    words: "descent|descend|ancestr|heritage|roots|ascendencia|descendiente|ra[i\xED]ces|herencia|antepasad|ancestral",
    word_fields: [
      "nation",
      "community",
      "source_1_quote",
      "source_2_quote",
      "affiliation_basis"
    ]
  },
  menu: [
    {
      key: "tasks",
      label: "Tasks"
    },
    {
      key: "records",
      label: "Records"
    },
    {
      key: "add",
      label: "Add",
      items: [
        "lead",
        "add_filmmaker",
        "add_film",
        "add_land"
      ]
    },
    {
      key: "entries",
      label: "Entries"
    },
    {
      key: "admins",
      label: "Administrators",
      owners_only: true
    },
    {
      key: "push",
      label: "Push the beta to the main site",
      owners_only: true
    }
  ],
  worklists: [
    {
      key: "film_no_language",
      label: "Films with no language",
      of: "film",
      kind: "correct_film",
      field: "languages",
      empty: [
        "languages"
      ],
      task: "Add the languages"
    },
    {
      key: "film_no_watch",
      label: "Films with no place to watch",
      of: "film",
      kind: "correct_media",
      field: "watch_1_url",
      empty: [
        "watch_1_url",
        "watch_2_url"
      ],
      task: "Find a place to watch it"
    },
    {
      key: "film_no_length",
      label: "Films with no length in minutes",
      of: "film",
      kind: "correct_film",
      field: "runtime_min",
      empty: [
        "runtime_min"
      ],
      task: "Add its length in minutes"
    },
    {
      key: "film_no_themes",
      label: "Films with no themes",
      of: "film",
      kind: "correct_film",
      field: "themes",
      empty: [
        "themes"
      ],
      task: "Add themes from a synopsis"
    },
    {
      key: "film_no_form",
      label: "Films with no form",
      of: "film",
      kind: "correct_film",
      field: "form",
      empty: [
        "form"
      ],
      task: "Add its form"
    },
    {
      key: "film_no_image",
      label: "Films with no image",
      of: "film",
      kind: "correct_media",
      field: "image_url",
      empty: [
        "image_url"
      ],
      task: "Find an image of the film"
    },
    {
      key: "film_no_year",
      label: "Films with no year",
      of: "film",
      kind: "correct_film",
      field: "year",
      empty: [
        "year"
      ],
      task: "Add the year"
    },
    {
      key: "maker_no_community",
      label: "Filmmakers with no community",
      of: "filmmaker",
      kind: "correct_filmmaker",
      field: "community",
      empty: [
        "community"
      ],
      task: "Add their community"
    },
    {
      key: "maker_one_source",
      label: "Filmmakers with one source only",
      of: "filmmaker",
      kind: "correct_filmmaker",
      field: "source_2_url",
      sources_at_most: 1,
      task: "Find a second source"
    },
    {
      key: "maker_open_question",
      label: "Filmmakers with an open question",
      of: "filmmaker",
      kind: "correct_filmmaker",
      field: "for_john",
      nonempty: [
        "open_questions"
      ],
      task: "Look into the open question"
    }
  ],
  kinds: {
    lead: {
      label: "A lead",
      lede: "A name worth looking into, when there is no page yet that names their people. It stays in the Queue, off the atlas, until someone finds that page.",
      action: "lead",
      target: null,
      owners_only: false,
      correction: false,
      file: "leads",
      status: "new",
      evidence_default: [],
      fields: [
        {
          name: "name",
          label: "Name",
          type: "text",
          required: true,
          group: "The lead"
        },
        {
          name: "title",
          label: "A film of theirs",
          type: "text",
          group: "The lead"
        },
        {
          name: "year",
          label: "Year",
          type: "year",
          group: "The lead"
        },
        {
          name: "evidence_url",
          label: "The page where you found them",
          type: "url",
          required: true,
          group: "The lead"
        },
        {
          name: "may_be_minor",
          label: "The person may be under 18",
          type: "yes",
          virtual: true,
          help: "Tick it if anything suggests so. The entry is then held for John.",
          group: "The lead"
        },
        {
          name: "for_john",
          label: "Note for John",
          type: "textarea",
          virtual: true,
          help: "Optional. Anything John should decide or know. It is kept with the entry.",
          group: "Note for John"
        }
      ]
    },
    add_filmmaker: {
      label: "A filmmaker",
      lede: "Someone who is not on the atlas yet, with their first film. You need a page that names their people in its own words, and a page that credits them as director.",
      action: "add filmmaker",
      target: null,
      owners_only: false,
      correction: false,
      evidence_default: [
        "source_1_url",
        "film_source"
      ],
      fields: [
        {
          name: "name",
          label: "Name",
          help: "The name they use as filmmaker.",
          type: "text",
          required: true,
          group: "Who they are"
        },
        {
          name: "aliases",
          label: "Other names or spellings",
          help: "Separate them with a semicolon.",
          type: "text",
          group: "Who they are"
        },
        {
          name: "entity",
          label: "A person or a collective",
          type: "select",
          list: "entity",
          required: true,
          group: "Who they are"
        },
        {
          name: "nation",
          label: "Their people, as the source names them",
          help: "Copy the source's word for their people. Do not translate or guess.",
          type: "text",
          required: true,
          group: "Who they are"
        },
        {
          name: "community",
          label: "Their community, as the source names it",
          type: "text",
          group: "Who they are"
        },
        {
          name: "affiliation_basis",
          label: "How the source says it",
          type: "select",
          list: "affiliation_basis",
          required: true,
          group: "Who they are"
        },
        {
          name: "country_codes",
          label: "Countries",
          help: "Only what a page states.",
          type: "multi",
          list: "country_code",
          group: "Who they are"
        },
        {
          name: "country_basis",
          label: "Why those countries",
          type: "select",
          list: "country_basis",
          with: [
            "country_codes"
          ],
          group: "Who they are"
        },
        {
          name: "lands",
          label: "Land on the atlas",
          help: "Optional. Pick from the atlas's lands. Leave it empty if unsure.",
          type: "lands",
          group: "Who they are"
        },
        {
          name: "may_be_minor",
          label: "The person may be under 18",
          type: "yes",
          virtual: true,
          help: "Tick it if anything suggests so. The entry is then held for John.",
          group: "Who they are"
        },
        {
          name: "source_1_url",
          label: "Page that names their people",
          type: "url",
          required: true,
          group: "Source for who they are"
        },
        {
          name: "source_1_quote",
          label: "The exact words on that page",
          help: "Copy the sentence that names their people, word for word. A summary in your own words is not enough.",
          type: "textarea",
          required: true,
          group: "Source for who they are"
        },
        {
          name: "source_1_detail",
          label: "What kind of page it is",
          help: "For example: Filmmaker biography. Then how close it is to them: A their own words, B a festival or institution, C press, D a database.",
          type: "detail",
          required: true,
          group: "Source for who they are"
        },
        {
          name: "title",
          label: "Film title, as credited",
          type: "text",
          required: true,
          group: "Their first film"
        },
        {
          name: "year",
          label: "Year",
          help: "Leave it empty for a film still in progress.",
          type: "year",
          group: "Their first film"
        },
        {
          name: "credit",
          label: "Their role on the film",
          type: "select",
          list: "directing_credit",
          required: true,
          group: "Their first film"
        },
        {
          name: "film_source",
          label: "Page that credits them as director",
          type: "url",
          required: true,
          group: "Their first film"
        },
        {
          name: "medium",
          label: "How the source describes the film",
          help: "For example: Short documentary.",
          type: "text",
          group: "Their first film"
        },
        {
          name: "runtime_min",
          label: "Length in minutes",
          type: "minutes",
          group: "Their first film"
        },
        {
          name: "form",
          label: "Form",
          type: "select",
          list: "form",
          group: "Their first film"
        },
        {
          name: "length",
          label: "Short or feature",
          type: "select",
          list: "length",
          group: "Their first film"
        },
        {
          name: "languages",
          label: "Languages spoken in the film",
          help: "Indigenous languages first. A language not in the list goes in the note below.",
          type: "multi",
          list: "language",
          group: "Their first film"
        },
        {
          name: "language_source",
          label: "Page that gives the languages",
          type: "url",
          with: [
            "languages"
          ],
          group: "Their first film"
        },
        {
          name: "themes",
          label: "Themes",
          help: "Only themes a published synopsis supports.",
          type: "multi",
          list: "theme",
          group: "Their first film"
        },
        {
          name: "primary_theme",
          label: "Main theme",
          type: "select",
          list: "theme",
          within: "themes",
          group: "Their first film"
        },
        {
          name: "theme_source",
          label: "Page with the synopsis",
          type: "url",
          with: [
            "themes",
            "primary_theme"
          ],
          group: "Their first film"
        },
        {
          name: "evidence_url",
          label: "Page that shows this entry",
          help: "Left empty, the page that names their people is used.",
          type: "url",
          group: "Their first film"
        },
        {
          name: "for_john",
          label: "Note for John",
          type: "textarea",
          virtual: true,
          help: "Optional. Anything John should decide or know. It is kept with the entry.",
          group: "Note for John"
        }
      ],
      file: "proposals",
      status: "accepted"
    },
    add_film: {
      label: "A film for a filmmaker",
      lede: "A film or credit for someone already on the atlas. You need a page that credits them on this film.",
      action: "add film",
      target: "filmmaker",
      owners_only: false,
      correction: false,
      evidence_default: [
        "film_source"
      ],
      fields: [
        {
          name: "title",
          label: "Film title, as credited",
          type: "text",
          required: true,
          group: "The film"
        },
        {
          name: "year",
          label: "Year",
          help: "Leave it empty for a film still in progress.",
          type: "year",
          group: "The film"
        },
        {
          name: "credit",
          label: "Their role on the film",
          type: "select",
          list: "directing_credit",
          required: true,
          group: "The film"
        },
        {
          name: "credit_note",
          label: "How the page credits them",
          help: "Optional. For example: Credited as co-director with the community.",
          type: "text",
          group: "The film"
        },
        {
          name: "film_source",
          label: "Page that credits them on this film",
          type: "url",
          required: true,
          group: "The film"
        },
        {
          name: "medium",
          label: "How the source describes the film",
          type: "text",
          group: "The film"
        },
        {
          name: "runtime_min",
          label: "Length in minutes",
          type: "minutes",
          group: "The film"
        },
        {
          name: "form",
          label: "Form",
          type: "select",
          list: "form",
          group: "The film"
        },
        {
          name: "length",
          label: "Short or feature",
          type: "select",
          list: "length",
          group: "The film"
        },
        {
          name: "languages",
          label: "Languages spoken in the film",
          help: "Indigenous languages first.",
          type: "multi",
          list: "language",
          group: "The film"
        },
        {
          name: "language_source",
          label: "Page that gives the languages",
          type: "url",
          with: [
            "languages"
          ],
          group: "The film"
        },
        {
          name: "themes",
          label: "Themes",
          help: "Only themes a published synopsis supports.",
          type: "multi",
          list: "theme",
          group: "The film"
        },
        {
          name: "primary_theme",
          label: "Main theme",
          type: "select",
          list: "theme",
          within: "themes",
          group: "The film"
        },
        {
          name: "theme_source",
          label: "Page with the synopsis",
          type: "url",
          with: [
            "themes",
            "primary_theme"
          ],
          group: "The film"
        },
        {
          name: "evidence_url",
          label: "Page that shows this entry",
          help: "Left empty, the credit page is used.",
          type: "url",
          group: "The film"
        },
        {
          name: "for_john",
          label: "Note for John",
          type: "textarea",
          virtual: true,
          help: "Optional. Anything John should decide or know. It is kept with the entry.",
          group: "Note for John"
        }
      ],
      file: "proposals",
      status: "accepted",
      section: "Add a film"
    },
    correct_filmmaker: {
      label: "Correct a filmmaker",
      lede: "Change only what is wrong. What you leave as it is stays as it is. To empty a box, delete its text.",
      action: "correct",
      target: "filmmaker",
      owners_only: false,
      correction: true,
      evidence_default: [],
      fields: [
        {
          name: "name",
          label: "Name",
          type: "text",
          group: "Who they are"
        },
        {
          name: "aliases",
          label: "Other names or spellings",
          help: "Separate them with a semicolon.",
          type: "text",
          group: "Who they are"
        },
        {
          name: "entity",
          type: "select",
          label: "A person or a collective",
          group: "Who they are",
          list: "entity"
        },
        {
          name: "nation",
          label: "Their people, as the source names them",
          type: "text",
          group: "Who they are"
        },
        {
          name: "community",
          label: "Their community, as the source names it",
          type: "text",
          group: "Who they are"
        },
        {
          name: "affiliation_basis",
          label: "How the source says it",
          type: "select",
          list: "affiliation_basis",
          group: "Who they are"
        },
        {
          name: "country_codes",
          type: "multi",
          label: "Countries",
          group: "Who they are",
          list: "country_code",
          help: "Only what a page states."
        },
        {
          name: "country_basis",
          type: "select",
          label: "Why those countries",
          group: "Who they are",
          list: "country_basis"
        },
        {
          name: "country_source",
          type: "url",
          label: "Page that gives the countries",
          group: "Who they are"
        },
        {
          name: "lands",
          label: "Land on the atlas",
          type: "lands",
          group: "Who they are"
        },
        {
          name: "source_1_url",
          label: "Page that names their people",
          type: "url",
          group: "Sources"
        },
        {
          name: "source_1_quote",
          label: "The exact words on that page",
          type: "textarea",
          group: "Sources"
        },
        {
          name: "source_1_detail",
          label: "What kind of page it is",
          type: "detail",
          group: "Sources"
        },
        {
          name: "source_2_url",
          label: "A second page",
          type: "url",
          group: "Sources"
        },
        {
          name: "source_2_quote",
          label: "Its words",
          type: "textarea",
          group: "Sources"
        },
        {
          name: "source_2_detail",
          label: "What kind of page it is",
          type: "detail",
          group: "Sources"
        },
        {
          name: "source_3_url",
          type: "url",
          label: "A third page",
          group: "Sources"
        },
        {
          name: "source_3_quote",
          type: "textarea",
          label: "Its words",
          group: "Sources"
        },
        {
          name: "source_3_detail",
          type: "detail",
          label: "What kind of page it is",
          group: "Sources"
        },
        {
          name: "maker_notes",
          type: "textarea",
          label: "Working note on this filmmaker",
          group: "Notes",
          owners_only: true,
          help: "Kept in the CSV; not shown on the site."
        },
        {
          name: "evidence_url",
          label: "Page that shows the correction",
          type: "url",
          required: true,
          group: "Your source"
        },
        {
          name: "for_john",
          label: "Note for John",
          type: "textarea",
          virtual: true,
          help: "Optional. Anything John should decide or know. It is kept with the entry.",
          group: "Note for John"
        }
      ],
      file: "proposals",
      status: "accepted",
      section: "Filmmaker"
    },
    correct_film: {
      label: "Correct a film",
      lede: "Change only what is wrong. What you leave as it is stays as it is. To empty a box, delete its text.",
      action: "correct",
      target: "film",
      owners_only: false,
      correction: true,
      evidence_default: [],
      fields: [
        {
          name: "title",
          label: "Title",
          type: "text",
          group: "The film"
        },
        {
          name: "year",
          label: "Year",
          type: "year",
          group: "The film"
        },
        {
          name: "medium",
          type: "text",
          label: "How the source describes the film",
          group: "The film",
          help: "For example: Short documentary."
        },
        {
          name: "form",
          label: "Form",
          type: "select",
          list: "form",
          group: "The film"
        },
        {
          name: "length",
          label: "Short or feature",
          type: "select",
          list: "length",
          group: "The film"
        },
        {
          name: "runtime_min",
          label: "Length in minutes",
          type: "minutes",
          group: "The film"
        },
        {
          name: "themes",
          label: "Themes",
          type: "multi",
          list: "theme",
          group: "Themes and languages"
        },
        {
          name: "primary_theme",
          label: "Main theme",
          type: "select",
          list: "theme",
          within: "themes",
          group: "Themes and languages"
        },
        {
          name: "theme_source",
          label: "Page with the synopsis",
          help: "Needed when you change the themes.",
          type: "url",
          with: [
            "themes",
            "primary_theme"
          ],
          group: "Themes and languages"
        },
        {
          name: "languages",
          label: "Languages spoken in the film",
          type: "multi",
          list: "language",
          group: "Themes and languages"
        },
        {
          name: "language_source",
          label: "Page that gives the languages",
          help: "Needed when you change the languages.",
          type: "url",
          with: [
            "languages"
          ],
          group: "Themes and languages"
        },
        {
          name: "language_note",
          type: "text",
          label: "Note on the languages",
          group: "Themes and languages",
          help: "For example: a language that is not in the list."
        },
        {
          name: "evidence_url",
          label: "Page that shows the correction",
          type: "url",
          required: true,
          group: "Your source"
        },
        {
          name: "for_john",
          label: "Note for John",
          type: "textarea",
          virtual: true,
          help: "Optional. Anything John should decide or know. It is kept with the entry.",
          group: "Note for John"
        }
      ],
      file: "proposals",
      status: "accepted",
      section: "Film"
    },
    correct_credit: {
      label: "Correct a credit",
      lede: "One filmmaker's credit on one film: their role, how the page credits them, who else directed it, and the page for the credit.",
      action: "correct",
      target: "film",
      owners_only: false,
      correction: true,
      evidence_default: [],
      fields: [
        {
          name: "credit_of",
          label: "Whose credit",
          type: "filmmaker_id",
          virtual: true,
          required: true,
          group: "The credit"
        },
        {
          name: "credit",
          label: "Their role on the film",
          type: "select",
          list: "credit",
          group: "The credit"
        },
        {
          name: "credit_note",
          label: "How the page credits them",
          type: "text",
          group: "The credit"
        },
        {
          name: "co_directed_with",
          label: "Who directed it with them",
          type: "filmmaker_ids",
          help: "Only when a page says each of them directed it.",
          group: "The credit"
        },
        {
          name: "film_source",
          label: "Page that credits them on this film",
          type: "url",
          group: "The credit"
        },
        {
          name: "film_notes",
          type: "textarea",
          label: "Working note on this credit",
          group: "The credit",
          owners_only: true,
          help: "Kept in the CSV; not shown on the site."
        },
        {
          name: "evidence_url",
          label: "Page that shows the change",
          type: "url",
          required: true,
          group: "Your source"
        },
        {
          name: "for_john",
          label: "Note for John",
          type: "textarea",
          virtual: true,
          help: "Optional. Anything John should decide or know. It is kept with the entry.",
          group: "Note for John"
        }
      ],
      file: "proposals",
      status: "accepted",
      section: "Credits"
    },
    correct_media: {
      label: "Images and where to watch",
      lede: "An image of the film from a page about the film, and a page where the whole film can be watched.",
      action: "correct",
      target: "film",
      owners_only: false,
      correction: true,
      evidence_default: [
        "image_page",
        "watch_1_url"
      ],
      fields: [
        {
          name: "watch_1_label",
          label: "Watch link: its words",
          help: "For example: Watch at the NFB.",
          type: "text",
          with: [
            "watch_1_url"
          ],
          group: "Where to watch"
        },
        {
          name: "watch_1_url",
          label: "Watch link: address",
          help: "Only a page where the whole film can be watched.",
          type: "url",
          group: "Where to watch"
        },
        {
          name: "watch_1_note",
          label: "Watch link: note",
          help: "For example: Free to stream in Canada.",
          type: "text",
          group: "Where to watch"
        },
        {
          name: "watch_2_label",
          type: "text",
          label: "Second watch link: its words",
          group: "Where to watch"
        },
        {
          name: "watch_2_url",
          type: "url",
          label: "Second watch link: address",
          group: "Where to watch"
        },
        {
          name: "watch_2_note",
          type: "text",
          label: "Second watch link: note",
          group: "Where to watch"
        },
        {
          name: "image_url",
          label: "Image address",
          help: "An image of this film, from a page about this film.",
          type: "url",
          group: "Image"
        },
        {
          name: "image_page",
          label: "Page where the image is",
          type: "url",
          with: [
            "image_url"
          ],
          group: "Image"
        },
        {
          name: "image_credit",
          label: "Image credit",
          type: "text",
          with: [
            "image_url"
          ],
          group: "Image"
        },
        {
          name: "image_kind",
          label: "What the image is",
          type: "text",
          suggest: "image_kind",
          help: "For example: Film still, Film poster, Video thumbnail.",
          group: "Image"
        },
        {
          name: "evidence_url",
          label: "Page that shows the change",
          type: "url",
          required: true,
          group: "Your source"
        },
        {
          name: "for_john",
          label: "Note for John",
          type: "textarea",
          virtual: true,
          help: "Optional. Anything John should decide or know. It is kept with the entry.",
          group: "Note for John"
        }
      ],
      file: "proposals",
      status: "accepted",
      section: "Images and where to watch"
    },
    correct_land: {
      label: "Correct a land",
      lede: "The name the atlas shows, other names, what the name names, or its point. Only what the sources state (Atlas Lands rule).",
      action: "correct land",
      target: "land",
      owners_only: true,
      correction: true,
      file: "lands",
      status: "accepted",
      evidence_default: [
        "name_source_url",
        "location_source"
      ],
      fields: [
        {
          name: "name",
          label: "Name the atlas shows",
          type: "text",
          group: "The land"
        },
        {
          name: "aliases",
          label: "Other names",
          type: "text",
          help: "Separate them with a semicolon.",
          group: "The land"
        },
        {
          name: "kind",
          label: "What the name names",
          type: "select",
          list: "land_kind",
          group: "The land"
        },
        {
          name: "people",
          label: "Its people",
          type: "text",
          group: "The land"
        },
        {
          name: "name_source",
          label: "Where the name comes from",
          type: "text",
          group: "The land"
        },
        {
          name: "name_source_url",
          label: "Page for the name",
          type: "url",
          group: "The land"
        },
        {
          name: "name_note",
          type: "text",
          label: "Note on the name",
          group: "The land"
        },
        {
          name: "place",
          label: "Place of the point",
          type: "text",
          group: "The point"
        },
        {
          name: "lat",
          label: "Latitude",
          type: "coordinate",
          group: "The point",
          with: [
            "lon"
          ]
        },
        {
          name: "lon",
          label: "Longitude",
          type: "coordinate",
          group: "The point",
          with: [
            "lat"
          ]
        },
        {
          name: "location_source",
          label: "Gazetteer or page for the point",
          type: "url",
          group: "The point"
        },
        {
          name: "location_note",
          type: "text",
          label: "Note on the point",
          group: "The point"
        },
        {
          name: "country_codes",
          type: "multi",
          label: "Countries",
          group: "The point",
          list: "country_code"
        },
        {
          name: "shown",
          type: "select",
          label: "Shown on the atlas",
          group: "The point",
          list: "land_shown",
          help: '"held" keeps its links to filmmakers off the site.'
        },
        {
          name: "evidence_url",
          label: "Page that shows the change",
          type: "url",
          group: "Your source",
          required: true,
          help: "Left empty, the page for the name or the point is used."
        },
        {
          name: "for_john",
          label: "Note for John",
          type: "textarea",
          virtual: true,
          help: "Optional. Anything John should decide or know. It is kept with the entry.",
          group: "Note for John"
        }
      ],
      section: "Land"
    },
    add_land: {
      label: "A land or community point",
      lede: "A new entry in the Atlas Lands table, resting on its own sources. A community point takes an id of the form LAND-ICA-NAME.",
      action: "add land",
      target: null,
      owners_only: true,
      correction: false,
      file: "lands",
      status: "accepted",
      evidence_default: [
        "name_source_url",
        "location_source"
      ],
      fields: [
        {
          name: "land_id",
          label: "Its id",
          type: "land_new_id",
          required: true,
          help: "For example LAND-ICA-SUMPANGO: capital letters, digits and hyphens.",
          group: "The land"
        },
        {
          name: "name",
          label: "Name the atlas shows",
          type: "text",
          required: true,
          group: "The land"
        },
        {
          name: "kind",
          label: "What the name names",
          type: "select",
          list: "land_kind",
          required: true,
          group: "The land"
        },
        {
          name: "people",
          label: "Its people",
          type: "text",
          group: "The land"
        },
        {
          name: "aliases",
          label: "Other names",
          type: "text",
          group: "The land"
        },
        {
          name: "name_source",
          label: "Where the name comes from",
          type: "text",
          group: "The land"
        },
        {
          name: "name_source_url",
          label: "Page for the name",
          type: "url",
          group: "The land"
        },
        {
          name: "place",
          label: "Place of the point",
          type: "text",
          group: "The point"
        },
        {
          name: "lat",
          label: "Latitude",
          type: "coordinate",
          with: [
            "lon"
          ],
          group: "The point"
        },
        {
          name: "lon",
          label: "Longitude",
          type: "coordinate",
          with: [
            "lat"
          ],
          group: "The point"
        },
        {
          name: "location_source",
          label: "Gazetteer or page for the point",
          type: "url",
          with: [
            "lat"
          ],
          group: "The point"
        },
        {
          name: "evidence_url",
          label: "Page that shows the land",
          type: "url",
          group: "Your source",
          required: true,
          help: "Left empty, the page for the name or the point is used."
        },
        {
          name: "for_john",
          label: "Note for John",
          type: "textarea",
          virtual: true,
          help: "Optional. Anything John should decide or know. It is kept with the entry.",
          group: "Note for John"
        }
      ]
    },
    remove: {
      label: "Take a record off",
      lede: "Takes a filmmaker, or one film credit, off the beta. Nothing is deleted: the record goes back to the Queue. Say why in plain words; do not write about the person's people or identity.",
      action: "remove",
      target: "any",
      owners_only: true,
      correction: false,
      evidence_default: [],
      fields: [
        {
          name: "credit_of",
          virtual: true,
          label: "Whose credit",
          help: "For a film: the filmmaker whose credit comes off. Left empty, every credit on the film comes off.",
          type: "filmmaker_id",
          group: "Why"
        },
        {
          name: "reason",
          virtual: true,
          label: "Why it comes off",
          type: "textarea",
          required: true,
          group: "Why"
        },
        {
          name: "for_john",
          label: "Note for John",
          type: "textarea",
          virtual: true,
          help: "Optional. Anything John should decide or know. It is kept with the entry.",
          group: "Note for John"
        }
      ],
      file: "proposals",
      status: "accepted",
      section: "Take off"
    }
  },
  push: {
    label: "Push the beta to the main site",
    sentence: "This copies the beta, as it is now, to the public main site; the beta and the private Queue stay as they are.",
    date_label: "(entry area)",
    fixed_line: "Requested by atlas owner: promote current beta/ to published root using tools/promote_beta.py; preserve beta and private research Queue."
  },
  lists: {
    entity: [
      "Person",
      "Collective",
      "Collaborator (Non-Indigenous)"
    ],
    affiliation_basis: [
      "Own words",
      "Biography or programme",
      "Heritage or descent",
      "Membership or citizenship",
      "Collective",
      "Needs review"
    ],
    country_basis: [
      "Home community or residence",
      "Catalogue or programme country",
      "Film production country",
      "Unassigned"
    ],
    credit: [
      "Director",
      "Co-director",
      "Collective direction",
      "Director and writer",
      "Director and producer",
      "Director, writer and producer",
      "Segment director",
      "Filmmaker",
      "Producer",
      "Writer",
      "Crew",
      "Other role"
    ],
    directing_credit: [
      "Director",
      "Co-director",
      "Collective direction",
      "Director and writer",
      "Director and producer",
      "Director, writer and producer",
      "Segment director"
    ],
    form: [
      "Animation",
      "Documentary",
      "Experimental",
      "Fiction",
      "Hybrid",
      "Music Video"
    ],
    length: [
      "Feature",
      "Short"
    ],
    theme: [
      "Land Defense",
      "Water",
      "Extractivism",
      "Environmental Change",
      "More-than-Human Relations",
      "Food Sovereignty",
      "Sovereignty and Self-Determination",
      "Resistance Movements",
      "Borders",
      "Displacement and Migration",
      "Transborder Indigeneity",
      "State Violence and Genocide",
      "Justice, Truth and Reconciliation",
      "MMIWG2S",
      "Linguistic Preservation",
      "Memory and Oral History",
      "Elders and Knowledge",
      "Cosmology and Origin Stories",
      "Residential and Boarding Schools",
      "Archives, Museums and Repatriation",
      "Kinship",
      "Youth",
      "Women and Gender",
      "LGBTQIA2S",
      "Health and Healing",
      "Urban Indigeneity",
      "Music and Performance",
      "Art, Craft and Making",
      "Non-Conformity / Punk Film",
      "Self-Representation and Countering Stereotypes",
      "Collective and Community Media"
    ],
    language: [
      "Anishinaabemowin (Ojibwe)",
      "Atikamekw",
      "Ayuujk (Mixe)",
      "Blackfoot",
      "Cherokee",
      "Cree",
      "Plains Cree",
      "Denaakk\u2019e (Koyukon)",
      "Dene",
      "Din\xE9 (Navajo)",
      "Garifuna",
      "Haida",
      "H\xE4n",
      "Inuktitut",
      "I\xF1upiaq",
      "Kalaallisut",
      "Kichwa",
      "Lakota",
      "Mohawk",
      "Nlakapamuxcheen",
      "Pay\xF3mkawichum Chaamteela",
      "Q\u2019eqchi\u2019",
      "Secw\xE9pemcts\xEDn",
      "Ta\xEDno",
      "Tewa",
      "Tup\xED",
      "English",
      "Spanish",
      "Portuguese",
      "French",
      "Vietnamese",
      "Aymara",
      "Mapudungun",
      "Ika (Arhuaco)",
      "Me'phaa (Tlapanec)",
      "Tsotsil (Tzotzil)",
      "Wayuunaiki",
      "Chinuk Wawa",
      "Shuar",
      "Siekopai",
      "Waorani",
      "Damana (Wiwa)",
      "Huave",
      "Innu-aimun",
      "Quechua",
      "German"
    ],
    language_also: {
      "Anishinaabemowin (Ojibwe)": "Ojibwe; Ojibway; Anishinaabemowin",
      Atikamekw: "Nehirowimowin",
      "Ayuujk (Mixe)": "Ayuujk / Mixe; Ayuujk; Mixe",
      Blackfoot: "Siksikai\u2019powahsin",
      "Plains Cree": "Nehiyawewin; n\u0113hiyaw\u0113win",
      "Denaakk\u2019e (Koyukon)": "Denaakk\u2019e; Koyukon",
      "Din\xE9 (Navajo)": "Din\xE9; Navajo; Din\xE9 Bizaad",
      I\u00F1upiaq: "Inupiaq",
      Kalaallisut: "Kalaallisut (Greenlandic); Greenlandic",
      Mohawk: "Kanien\u2019k\xE9ha",
      "Pay\xF3mkawichum Chaamteela": "Luise\xF1o",
      Secw\u00E9pemcts\u00EDn: "Secwepemcts\xEDn; Secwepemctsin; Shuswap",
      Ta\u00EDno: "Ta\xEDno dialect of Island Arawak Wahiyani",
      Spanish: "Espa\xF1ol",
      Portuguese: "Portugu\xEAs",
      French: "Fran\xE7ais",
      Aymara: "Aimara; Aymara",
      Mapudungun: "Mapuche language; la lengua del pueblo mapuche",
      "Ika (Arhuaco)": "Arhuaco; Ika; Iku",
      "Me'phaa (Tlapanec)": "Me\u2019phaa; Me' phaa (Tlapaneco); Tlapanec; Tlapaneco",
      "Tsotsil (Tzotzil)": "Tzotzil; Tsotsil; Bats\u2019i K\u2019op",
      Wayuunaiki: "Wayuu",
      "Chinuk Wawa": "Chinook Jargon; chinuk wawa",
      Shuar: "Shuar Chicham",
      Siekopai: "Secoya; Siekopai; Paikoka",
      Waorani: "Huaorani; Wao Tededo",
      "Damana (Wiwa)": "Damana; Wiwa; Malayo",
      Huave: "Ikoots; huave; Ombeayi\xFCts; Ombeay\xFCjts; Umbeyats; Umbeayuiits",
      "Innu-aimun": "Innu; Montagnais",
      German: "Deutsch"
    },
    country_code: [
      "ATG",
      "ARG",
      "BHS",
      "BRB",
      "BLZ",
      "BOL",
      "BRA",
      "CAN",
      "CHL",
      "COL",
      "CRI",
      "CUB",
      "DMA",
      "DOM",
      "ECU",
      "SLV",
      "GRD",
      "GTM",
      "GUY",
      "HTI",
      "HND",
      "JAM",
      "MEX",
      "NIC",
      "PAN",
      "PRY",
      "PER",
      "KNA",
      "LCA",
      "VCT",
      "SUR",
      "TTO",
      "USA",
      "URY",
      "VEN",
      "PRI",
      "GRL",
      "GUF"
    ],
    country_name: {
      ATG: "Antigua and Barbuda",
      ARG: "Argentina",
      BHS: "Bahamas",
      BRB: "Barbados",
      BLZ: "Belize",
      BOL: "Bolivia",
      BRA: "Brazil",
      CAN: "Canada",
      CHL: "Chile",
      COL: "Colombia",
      CRI: "Costa Rica",
      CUB: "Cuba",
      DMA: "Dominica",
      DOM: "Dominican Republic",
      ECU: "Ecuador",
      SLV: "El Salvador",
      GRD: "Grenada",
      GTM: "Guatemala",
      GUY: "Guyana",
      HTI: "Haiti",
      HND: "Honduras",
      JAM: "Jamaica",
      MEX: "Mexico",
      NIC: "Nicaragua",
      PAN: "Panama",
      PRY: "Paraguay",
      PER: "Peru",
      KNA: "Saint Kitts and Nevis",
      LCA: "Saint Lucia",
      VCT: "Saint Vincent and the Grenadines",
      SUR: "Suriname",
      TTO: "Trinidad and Tobago",
      USA: "United States",
      URY: "Uruguay",
      VEN: "Venezuela",
      PRI: "Puerto Rico",
      GRL: "Kalaallit Nunaat / Greenland",
      GUF: "French Guiana"
    },
    authority: [
      "A",
      "B",
      "C",
      "D"
    ],
    land_kind: [
      "Land",
      "People",
      "Language"
    ],
    image_kind: [
      "Film still",
      "Video thumbnail",
      "Film still or poster",
      "Film poster",
      "Film publicity image",
      "Film image",
      "Poster"
    ],
    land_shown: [
      "yes",
      "held"
    ]
  },
  task_statuses: {
    open: "Open",
    in_hand: "In hand",
    sent: "Sent",
    done: "Done",
    held: "Held for John"
  },
  records: {
    filmmaker: [
      "correct_filmmaker",
      "add_film",
      "remove"
    ],
    film: [
      "correct_film",
      "correct_media",
      "correct_credit",
      "remove"
    ],
    land: [
      "correct_land"
    ]
  },
  owner_columns: [
    "maker_notes",
    "film_notes",
    "audit_note"
  ]
};

// ../../beta/entry/validate.js
var TOP_KEYS = ["kind", "target", "fields", "note"];
function splitList(value) {
  const parts = Array.isArray(value) ? value : String(value ?? "").split(";");
  const out = [];
  for (const p of parts) {
    const t = String(p ?? "").trim();
    if (t && !out.includes(t)) out.push(t);
  }
  return out;
}
function labelOf(f) {
  return f.label || f.name;
}
function validateEntry(schema, body, role) {
  const errors = [];
  const fail = (m) => {
    errors.push(m);
  };
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, errors: ["The entry is empty."], entry: null };
  }
  for (const k of Object.keys(body)) {
    if (k === "publish") fail("Entries go to the beta only; the main site is changed by the separate push.");
    else if (!TOP_KEYS.includes(k)) fail(`Unknown part of the entry: ${k}.`);
  }
  const kind = schema.kinds[body.kind];
  if (!kind) return { ok: false, errors: errors.concat(["Choose what kind of entry this is."]), entry: null };
  if (kind.owners_only && role !== "owner") fail("Only an owner of the atlas can do this.");
  const P = schema.patterns;
  const re = (name) => new RegExp(P[name]);
  const target = String(body.target ?? "").trim();
  if (kind.target === null && target) fail("This kind of entry has no record to aim at.");
  if (kind.target === "filmmaker" && !re("filmmaker_id").test(target)) fail("Choose the filmmaker this is about.");
  if (kind.target === "film" && !re("film_id").test(target)) fail("Choose the film this is about.");
  if (kind.target === "any" && !re("filmmaker_id").test(target) && !re("film_id").test(target)) fail("Choose the filmmaker or film this is about.");
  if (kind.target === "land" && !re("land_id").test(target)) fail("Choose the land this is about.");
  const given = body.fields ?? {};
  if (typeof given !== "object" || Array.isArray(given)) fail("The entry has no fields.");
  const byName = Object.fromEntries(kind.fields.map((f) => [f.name, f]));
  for (const k of Object.keys(given || {})) if (!byName[k]) fail(`Unknown box: ${k}.`);
  const L = schema.lists, lim = schema.limits, CLEAR = schema.clear;
  const fields = {};
  for (const f of kind.fields) {
    const raw = given?.[f.name];
    if (raw === void 0 || raw === null) continue;
    if (f.owners_only && role !== "owner") {
      fail(`${labelOf(f)}: only an owner of the atlas can change this.`);
      continue;
    }
    if (typeof raw !== "string" && !(f.type === "multi" && Array.isArray(raw)) && !(f.type === "lands" && Array.isArray(raw))) {
      fail(`${labelOf(f)}: not text.`);
      continue;
    }
    let value = Array.isArray(raw) ? raw : raw.trim();
    if (!Array.isArray(value) && value === "") continue;
    if (!Array.isArray(value) && value === CLEAR) {
      if (!kind.correction) fail(`${labelOf(f)}: a box can only be emptied in a correction.`);
      else if (schema.no_clear.includes(f.name)) fail(`${labelOf(f)} cannot be emptied.`);
      else fields[f.name] = CLEAR;
      continue;
    }
    switch (f.type) {
      case "text":
        if (value.length > lim.text) fail(`${labelOf(f)}: too long.`);
        if (/[\r\n]/.test(value)) fail(`${labelOf(f)}: one line only.`);
        break;
      case "textarea":
        if (value.length > lim.textarea) fail(`${labelOf(f)}: too long.`);
        break;
      case "url":
        if (!re("url").test(value)) fail(`${labelOf(f)}: give the full web address of the page, starting with https://.`);
        break;
      case "year":
        if (!re("year").test(value)) fail(`${labelOf(f)}: four digits, for example 2019.`);
        break;
      case "minutes":
        if (!re("minutes").test(value)) fail(`${labelOf(f)}: a whole number of minutes.`);
        break;
      case "detail":
        if (!re("detail").test(value)) fail(`${labelOf(f)}: say what kind of page it is and choose A, B, C or D.`);
        break;
      case "filmmaker_id":
        if (!re("filmmaker_id").test(value)) fail(`${labelOf(f)}: choose a filmmaker from the list.`);
        break;
      case "filmmaker_ids": {
        const items = splitList(value);
        if (items.some((x) => !re("filmmaker_id").test(x))) fail(`${labelOf(f)}: choose filmmakers from the list.`);
        value = items.join("; ");
        break;
      }
      case "coordinate":
        if (!re("coordinate").test(value) || Math.abs(Number(value)) > 180) fail(`${labelOf(f)}: a number such as -90.5521.`);
        break;
      case "land_new_id":
        if (!re("land_new_id").test(value)) fail(`${labelOf(f)}: LAND-ICA- then capital letters, for example LAND-ICA-SUMPANGO.`);
        break;
      case "yes":
        if (value !== "yes") fail(`${labelOf(f)}: tick it or leave it.`);
        break;
      case "select":
        if (!L[f.list].includes(value)) fail(`${labelOf(f)}: choose one of the words offered.`);
        break;
      case "multi": {
        const items = splitList(value);
        const bad = items.filter((x) => !L[f.list].includes(x));
        if (bad.length) fail(`${labelOf(f)}: not in the list: ${bad.join(", ")}.`);
        value = items.join("; ");
        break;
      }
      case "lands": {
        const items = splitList(value);
        const bad = items.filter((x) => !re("land_entry").test(x));
        if (bad.length) fail(`${labelOf(f)}: choose lands from the list (${bad.join(", ")}).`);
        value = items.join("; ");
        break;
      }
      default:
        fail(`${labelOf(f)}: unknown kind of box.`);
    }
    if (value !== "") fields[f.name] = value;
  }
  const has = (n) => fields[n] !== void 0 && fields[n] !== CLEAR;
  if (!fields.evidence_url) {
    const from = (kind.evidence_default || []).find((n) => has(n));
    if (from) fields.evidence_url = fields[from];
  }
  for (const f of kind.fields) {
    if (f.required && fields[f.name] === void 0) fail(`${labelOf(f)}: needed.`);
    if (f.with && f.with.some(has) && !has(f.name)) fail(`${labelOf(f)}: needed with what you entered.`);
    if (f.within && has(f.name) && has(f.within) && !splitList(fields[f.within]).includes(fields[f.name])) {
      fail(`${labelOf(f)}: must be one of the themes chosen.`);
    }
  }
  if (kind.correction && !Object.keys(fields).some((n) => n !== "evidence_url")) fail("Nothing was changed.");
  if (fields.lat !== void 0 && fields.lat !== CLEAR && Math.abs(Number(fields.lat)) > 90) fail("Latitude: between -90 and 90.");
  if (body.kind === "remove" && re("filmmaker_id").test(target) && fields.credit_of) {
    fail("Whose credit: only for a film.");
  }
  const note = String(body.note ?? "").trim();
  if (note.length > lim.note) fail("The note is too long.");
  return { ok: errors.length === 0, errors, entry: { kind: body.kind, target, fields, note } };
}

// worker/worker.js
var GOOGLE_CERTS = "https://www.googleapis.com/oauth2/v3/certs";
var GOOGLE_ISS = ["accounts.google.com", "https://accounts.google.com"];
var GITHUB_JWKS = "https://token.actions.githubusercontent.com/.well-known/jwks";
var GITHUB_ISS = "https://token.actions.githubusercontent.com";
var MAX_BODY = 100 * 1024;
var MAX_WORKLISTS = 8 * 1024 * 1024;
var NUDGE_GAP = 8 * 60 * 1e3;
var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
var HttpError = class extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
};
function b64urlBytes(s) {
  s = s.replace(/-/g, "+").replace(/_/g, "/");
  while (s.length % 4) s += "=";
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
var b64urlJson = (s) => JSON.parse(new TextDecoder().decode(b64urlBytes(s)));
function stamp(t) {
  return new Date(t).toISOString().replace(/[-:T]/g, "").slice(0, 14);
}
function randomHex(n) {
  const a = new Uint8Array(n);
  crypto.getRandomValues(a);
  return [...a].map((x) => x.toString(16).padStart(2, "0")).join("");
}
function makeWorker(schema, opts = {}) {
  const now = opts.now || (() => Date.now());
  const keySets = /* @__PURE__ */ new Map();
  async function loadKeys(url, force) {
    const have = keySets.get(url);
    if (have && !force && have.until > now()) return have;
    const res = await fetch(url);
    if (!res.ok) throw new HttpError(503, "Could not read the signing keys.");
    const body = await res.json();
    const keys = /* @__PURE__ */ new Map();
    for (const jwk of body.keys || []) {
      if (jwk.kty !== "RSA" || !jwk.kid) continue;
      const key = await crypto.subtle.importKey(
        "jwk",
        { kty: "RSA", n: jwk.n, e: jwk.e, alg: "RS256", ext: true },
        { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
        false,
        ["verify"]
      );
      keys.set(jwk.kid, key);
    }
    const age = /max-age=(\d+)/.exec(res.headers.get("cache-control") || "");
    const set = { keys, until: now() + 1e3 * Math.min(age ? Number(age[1]) : 3600, 6 * 3600), fetched: now() };
    keySets.set(url, set);
    return set;
  }
  async function verifyJwt(token, url) {
    const parts = String(token || "").split(".");
    if (parts.length !== 3) throw new HttpError(401, "Sign in again.");
    let header, payload;
    try {
      header = b64urlJson(parts[0]);
      payload = b64urlJson(parts[1]);
    } catch {
      throw new HttpError(401, "Sign in again.");
    }
    if (header.alg !== "RS256" || !header.kid) throw new HttpError(401, "Sign in again.");
    let set = await loadKeys(url, false);
    if (!set.keys.has(header.kid) && now() - set.fetched > 60 * 1e3) set = await loadKeys(url, true);
    const key = set.keys.get(header.kid);
    if (!key) throw new HttpError(401, "Sign in again.");
    const ok = await crypto.subtle.verify(
      "RSASSA-PKCS1-v1_5",
      key,
      b64urlBytes(parts[2]),
      new TextEncoder().encode(parts[0] + "." + parts[1])
    );
    if (!ok) throw new HttpError(401, "Sign in again.");
    const t = now() / 1e3;
    if (typeof payload.exp !== "number" || payload.exp <= t) throw new HttpError(401, "Your sign-in has expired. Sign in again.");
    if (typeof payload.nbf === "number" && payload.nbf > t + 60) throw new HttpError(401, "Sign in again.");
    return payload;
  }
  const LIVE = ["open", "in_hand", "sent", "held"];
  const LIVE_SQL = "('open','in_hand','sent','held')";
  const iso = () => new Date(now()).toISOString();
  const all = async (stmt) => (await stmt.all()).results || [];
  async function googleUser(request, env) {
    const token = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
    if (!token) throw new HttpError(401, "Sign in first.");
    const p = await verifyJwt(token, GOOGLE_CERTS);
    if (!GOOGLE_ISS.includes(p.iss)) throw new HttpError(401, "Sign in again.");
    if (!env.GOOGLE_CLIENT_ID || p.aud !== env.GOOGLE_CLIENT_ID) throw new HttpError(401, "Sign in again.");
    if (p.azp !== void 0 && p.azp !== env.GOOGLE_CLIENT_ID) throw new HttpError(401, "Sign in again.");
    if (!(p.email_verified === true || p.email_verified === "true") || !p.email) throw new HttpError(403, "This Google account has no verified address.");
    const email = String(p.email).toLowerCase();
    const listed = await env.DB.prepare("SELECT name, role FROM admins WHERE email = ?").bind(email).first();
    const owner = String(env.OWNER_EMAIL || "").toLowerCase();
    if (email === owner) return { email, name: listed?.name || p.name || "Atlas owner", role: "owner" };
    if (!listed) throw new HttpError(403, "This address is not on the list of administrators.");
    return { email, name: listed.name || p.name || email.split("@")[0], role: listed.role === "owner" ? "owner" : "editor" };
  }
  async function githubCaller(request, env) {
    const token = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
    if (!token) throw new HttpError(401, "No token.");
    const p = await verifyJwt(token, GITHUB_JWKS);
    const origin = new URL(request.url).origin;
    const repo = env.GITHUB_REPOSITORY_ALLOWED;
    if (p.iss !== GITHUB_ISS) throw new HttpError(401, "Wrong issuer.");
    if (p.aud !== origin) throw new HttpError(401, "Wrong audience.");
    if (!repo || p.repository !== repo) throw new HttpError(403, "Wrong repository.");
    if (p.ref !== "refs/heads/main") throw new HttpError(403, "Wrong branch.");
    if (!String(p.workflow_ref || "").startsWith(`${repo}/.github/workflows/entry-apply.yml@refs/heads/main`)) throw new HttpError(403, "Wrong workflow.");
    if (env.GITHUB_REPOSITORY_ID && String(p.repository_id) !== String(env.GITHUB_REPOSITORY_ID)) throw new HttpError(403, "Wrong repository id.");
    return p;
  }
  async function readBody(request, limit = MAX_BODY) {
    const text = await request.text();
    if (text.length > limit) throw new HttpError(413, "The entry is too large.");
    try {
      return JSON.parse(text || "{}");
    } catch {
      throw new HttpError(400, "The entry could not be read.");
    }
  }
  const entryOut = (r, withEmail) => {
    const b = JSON.parse(r.body || "{}");
    return {
      id: r.id,
      kind: r.kind,
      target: r.target,
      fields: b.fields || {},
      note: b.note || "",
      status: r.status,
      message: r.message,
      commit: r.commit_sha,
      entered_by: withEmail ? { name: r.entered_name, email: r.entered_email } : { name: r.entered_name },
      role: r.role,
      entered_at: r.entered_at,
      result_at: r.result_at || ""
    };
  };
  const pushOut = (r, withEmail) => ({
    id: r.id,
    kind: "push",
    status: r.status,
    message: r.message,
    commit: r.commit_sha,
    requested_by: withEmail ? { name: r.requested_name, email: r.requested_email } : { name: r.requested_name },
    role: r.role,
    requested_at: r.requested_at,
    result_at: r.result_at || ""
  });
  async function nudge(env, why) {
    const token = env.GITHUB_DISPATCH_TOKEN, repo = env.GITHUB_REPOSITORY_ALLOWED;
    if (!token || !repo) return "off";
    const at = iso();
    const claim = await env.DB.prepare(`INSERT INTO documents (name, body, hash, updated) VALUES ('nudge:last', ?, '', ?)
        ON CONFLICT (name) DO UPDATE SET body = excluded.body, updated = excluded.updated WHERE documents.updated < ?`).bind(why, at, new Date(now() - NUDGE_GAP).toISOString()).run();
    if (!claim.meta.changes) return "recent";
    const res = await fetch(`https://api.github.com/repos/${repo}/actions/workflows/entry-apply.yml/dispatches`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "atlas-entry-area",
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ ref: "main" })
    });
    if (!res.ok) {
      await env.DB.prepare("UPDATE documents SET body = ? WHERE name = 'nudge:last'").bind(`${why}: GitHub answered ${res.status}`).run();
      return "failed";
    }
    return "sent";
  }
  async function scheduled(env) {
    if (!env.GITHUB_DISPATCH_TOKEN) return "off";
    const w = await env.DB.prepare("SELECT (SELECT COUNT(*) FROM entries WHERE status = 'pending') + (SELECT COUNT(*) FROM pushes WHERE status = 'pending') AS n").first();
    return w?.n ? nudge(env, "cron") : "nothing waiting";
  }
  async function route(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";
    const m = request.method;
    const DB = env.DB;
    if (path === "/pending" && m === "GET") {
      await githubCaller(request, env);
      const [e, p] = await DB.batch([
        DB.prepare("SELECT * FROM entries WHERE status = 'pending' ORDER BY entered_at LIMIT 200"),
        DB.prepare("SELECT * FROM pushes WHERE status = 'pending' ORDER BY requested_at")
      ]);
      const entries = e.results.map((r) => {
        const o = entryOut(r, false);
        delete o.status;
        delete o.message;
        delete o.commit;
        delete o.result_at;
        return o;
      });
      const pushes = p.results.map((r) => ({ id: r.id, kind: "push", requested_by: { name: r.requested_name }, role: r.role, requested_at: r.requested_at }));
      return { entries, pushes };
    }
    if (path === "/result" && m === "POST") {
      await githubCaller(request, env);
      const b = await readBody(request);
      const id = String(b.id || "");
      const isEntry = /^S\d{14}-[0-9a-f]{6,}$/.test(id), isPush = /^P\d{14}-[0-9a-f]{6,}$/.test(id);
      if (!isEntry && !isPush) throw new HttpError(400, "Unknown id.");
      if (!["applied", "refused", "held"].includes(b.status)) throw new HttpError(400, "status must be applied, held or refused.");
      if (b.status === "held" && isPush) throw new HttpError(400, "A push is applied or refused.");
      const at = iso(), msg = String(b.message || "").slice(0, 4e3);
      const commit = /^[0-9a-f]{7,40}$/.test(String(b.commit || "")) ? b.commit : "";
      const table = isEntry ? "entries" : "pushes";
      const r = await DB.prepare(`UPDATE ${table} SET status = ?, message = ?, commit_sha = ?, result_at = ? WHERE id = ? AND (status = 'pending' OR status = ?)`).bind(b.status, msg, commit, at, id, b.status).run();
      if (!r.meta.changes) {
        const row = await DB.prepare(`SELECT status FROM ${table} WHERE id = ?`).bind(id).first();
        throw new HttpError(row ? 409 : 404, row ? "Already decided." : "Unknown id.");
      }
      if (isEntry) {
        const st = b.status === "applied" ? "done" : b.status === "held" ? "held" : "in_hand";
        await DB.prepare(`UPDATE tasks SET status = ?, reason = ?, entry_id = CASE WHEN ? = 'in_hand' THEN NULL ELSE entry_id END,
            updated = ?, updated_name = 'Entry area' WHERE entry_id = ?`).bind(st, st === "done" ? "" : msg, st, at, id).run();
      }
      return { ok: true };
    }
    if (path === "/worklists/hash" && m === "GET") {
      await githubCaller(request, env);
      const rows = await all(DB.prepare("SELECT name, hash FROM documents WHERE name LIKE 'worklist%'"));
      return { hashes: Object.fromEntries(rows.map((r) => [r.name, r.hash])) };
    }
    if (path === "/worklists" && m === "PUT") {
      await githubCaller(request, env);
      const b = await readBody(request, MAX_WORKLISTS);
      const keys = new Set((schema.worklists || []).map((w) => w.key));
      const ids = /^(DIR|FILM)-\d{4,}$/;
      if (!b.meta || typeof b.meta !== "object" || typeof (b.lists || {}) !== "object") throw new HttpError(400, "Send {meta, lists, hashes}.");
      const at = iso(), stmts = [];
      for (const [k, v] of Object.entries(b.lists || {})) {
        if (!keys.has(k) || !Array.isArray(v) || v.some((x) => !Array.isArray(x) || !ids.test(x[0]) || typeof x[1] !== "string")) throw new HttpError(400, `Bad list ${k}.`);
        const body = JSON.stringify(v);
        if (body.length > 15e5) throw new HttpError(413, `List ${k} is too large for one row.`);
        stmts.push(DB.prepare("INSERT OR REPLACE INTO documents (name, body, hash, updated) VALUES (?, ?, ?, ?)").bind(`worklist:${k}`, body, String(b.hashes?.[k] || ""), at));
      }
      stmts.push(DB.prepare("INSERT OR REPLACE INTO documents (name, body, hash, updated) VALUES (?, ?, ?, ?)").bind("worklists:meta", JSON.stringify({ built: String(b.meta.built || ""), totals: b.meta.totals || {}, counts: b.meta.counts || {} }), String(b.hashes?.meta || ""), at));
      await DB.batch(stmts);
      return { ok: true, stored: stmts.length };
    }
    if (path === "/records/hash" && m === "GET") {
      await githubCaller(request, env);
      const rows = await all(DB.prepare("SELECT name, hash FROM documents WHERE name LIKE 'rec:%'"));
      return { hashes: Object.fromEntries(rows.map((r) => [r.name, r.hash])) };
    }
    if (path === "/records" && m === "PUT") {
      await githubCaller(request, env);
      const b = await readBody(request, MAX_WORKLISTS);
      const at = iso(), stmts = [], part = /^(?:[mf]:\d{2,4}|l:\d{1,2})$/;
      for (const [k, v] of Object.entries(b.shards || {})) {
        if (!part.test(k) || !v || typeof v !== "object" || Array.isArray(v)) throw new HttpError(400, `Bad part ${k}.`);
        const body = JSON.stringify(v);
        if (body.length > 18e5) throw new HttpError(413, `Part ${k} is too large for one row.`);
        stmts.push(DB.prepare("INSERT OR REPLACE INTO documents (name, body, hash, updated) VALUES (?, ?, ?, ?)").bind(`rec:${k}`, body, String(b.hashes?.[k] || ""), at));
      }
      if (b.meta) {
        if (!Array.isArray(b.keep) || b.keep.some((k) => !part.test(k))) throw new HttpError(400, "Send {meta, keep}.");
        stmts.push(DB.prepare("DELETE FROM documents WHERE name LIKE 'rec:_:%' AND name NOT IN (SELECT 'rec:' || value FROM json_each(?))").bind(JSON.stringify(b.keep)));
        stmts.push(DB.prepare("INSERT OR REPLACE INTO documents (name, body, hash, updated) VALUES (?, ?, ?, ?)").bind("rec:meta", JSON.stringify({ built: String(b.meta.built || at), counts: b.meta.counts || {} }), "", at));
      }
      if (!stmts.length) throw new HttpError(400, "Nothing to store.");
      if (stmts.length > 40) throw new HttpError(413, "Send fewer parts at a time.");
      await DB.batch(stmts);
      return { ok: true, stored: stmts.length };
    }
    const me = await googleUser(request, env);
    const owner = me.role === "owner";
    if (path === "/me" && m === "GET") return { email: me.email, name: me.name, role: me.role };
    if (path === "/start" && m === "GET") {
      const [t, w, r, a] = await Promise.all([
        taskList(env, me, null),
        DB.prepare("SELECT body FROM documents WHERE name = 'worklists:meta'").first(),
        DB.prepare("SELECT body FROM documents WHERE name = 'rec:meta'").first(),
        owner ? all(DB.prepare("SELECT email, name, role FROM admins ORDER BY name")) : null
      ]);
      return {
        ...t,
        me: { email: me.email, name: me.name, role: me.role },
        worklists: w ? JSON.parse(w.body) : { built: "", totals: {}, counts: {} },
        records: r ? JSON.parse(r.body) : null,
        admins: a || void 0,
        writes: env.GITHUB_DISPATCH_TOKEN ? "prompt" : "hourly"
      };
    }
    const rm = /^\/record\/([A-Za-z0-9-]{6,80})$/.exec(path);
    if (rm && m === "GET") {
      const id = rm[1];
      const n = Number((/(\d+)$/.exec(id) || [])[1]);
      let kind, part;
      if (/^DIR-\d{4,}$/.test(id)) {
        kind = "filmmaker";
        part = `m:${String(Math.floor(n / 100)).padStart(2, "0")}`;
      } else if (/^FILM-\d{4,}$/.test(id)) {
        kind = "film";
        part = `f:${String(Math.floor(n / 100)).padStart(2, "0")}`;
      } else if (new RegExp(schema.patterns.land_id).test(id)) {
        if (!owner) throw new HttpError(403, "Only an owner can open a land.");
        kind = "land";
        part = `l:${[...id].reduce((x, c) => x + c.charCodeAt(0), 0) % 12}`;
      } else throw new HttpError(404, "No such record.");
      const [doc, meta, ent] = await DB.batch([
        DB.prepare("SELECT body FROM documents WHERE name = ?").bind(`rec:${part}`),
        DB.prepare("SELECT body FROM documents WHERE name = 'rec:meta'"),
        DB.prepare("SELECT * FROM entries WHERE target = ? AND status IN ('pending', 'applied', 'held') ORDER BY entered_at DESC LIMIT 40").bind(id)
      ]);
      if (!meta.results[0]) throw new HttpError(503, "The records have not been read from the CSV files yet.");
      const built = JSON.parse(meta.results[0].body).built || "";
      const rec = doc.results[0] ? JSON.parse(doc.results[0].body)[id] : null;
      if (!rec) throw new HttpError(404, "This record is not in the CSV files the beta is made from.");
      const hide = owner ? [] : schema.owner_columns || [];
      const strip = (o) => {
        for (const c of hide) delete o[c];
        return o;
      };
      const changes = ent.results.map((r) => {
        const o = entryOut(r, false);
        return {
          id: o.id,
          kind: o.kind,
          fields: o.fields,
          status: o.status,
          message: o.message,
          by: o.entered_by.name,
          at: o.entered_at,
          waiting: o.status === "pending" || o.status === "applied" && (!built || o.result_at > built)
        };
      });
      return { id, kind, built, row: strip(rec.row || {}), films: rec.films, credits: rec.credits ? rec.credits.map(strip) : void 0, changes };
    }
    if (path === "/worklists" && m === "GET") {
      const r = await DB.prepare("SELECT body FROM documents WHERE name = 'worklists:meta'").first();
      return r ? JSON.parse(r.body) : { built: "", totals: {}, counts: {} };
    }
    if (path === "/submissions" && m === "POST") {
      const body = await readBody(request);
      const v = validateEntry(schema, body, me.role);
      if (!v.ok) throw new HttpError(422, v.errors.join(" "));
      const at = iso(), id = `S${stamp(now())}-${randomHex(4)}`;
      const gaps = (schema.worklists || []).filter((w) => w.kind === v.entry.kind).map((w) => w.key);
      await DB.batch([
        DB.prepare("INSERT INTO entries (id, kind, target, body, entered_name, entered_email, role, entered_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").bind(id, v.entry.kind, v.entry.target, JSON.stringify({ fields: v.entry.fields, note: v.entry.note }), me.name, me.email, me.role, at),
        // a task this person holds for the same record (and the same kind of form) moves to "Sent"
        DB.prepare(`UPDATE tasks SET status = 'sent', entry_id = ?, reason = '', updated = ?, updated_name = ?
            WHERE assigned_email = ? AND status IN ('open', 'in_hand') AND record_id = ?
              AND (gap = '' OR gap IN (SELECT value FROM json_each(?)))`).bind(id, at, me.name, me.email, v.entry.target, JSON.stringify(gaps))
      ]);
      ctx?.waitUntil?.(nudge(env, "entry").catch(() => {
      }));
      return { id, at, writes: env.GITHUB_DISPATCH_TOKEN ? "prompt" : "hourly", status: 201 };
    }
    if (path === "/submissions" && m === "GET") {
      const everyone = url.searchParams.get("all") === "1";
      if (everyone && !owner) throw new HttpError(403, "Only an owner can see every entry.");
      const rows = everyone ? await all(DB.prepare("SELECT * FROM entries ORDER BY entered_at DESC LIMIT 300")) : await all(DB.prepare("SELECT * FROM entries WHERE entered_email = ? ORDER BY entered_at DESC LIMIT 300").bind(me.email));
      return { submissions: rows.map((r) => entryOut(r, everyone || r.entered_email === me.email)) };
    }
    if (path === "/admins" && (m === "GET" || m === "PUT")) {
      if (!owner) throw new HttpError(403, "Only an owner can see or change the list.");
      if (m === "PUT") {
        const b = await readBody(request);
        if (!Array.isArray(b.admins)) throw new HttpError(400, "Send {admins: [...]}.");
        const seen = /* @__PURE__ */ new Set(), list = [];
        for (const a of b.admins) {
          const email = String(a?.email || "").trim().toLowerCase(), name = String(a?.name || "").trim();
          if (!EMAIL.test(email)) throw new HttpError(422, `Not an e-mail address: ${email || "(empty)"}.`);
          if (!name || name.length > 100) throw new HttpError(422, `Give a name for ${email}.`);
          if (!["owner", "editor"].includes(a.role)) throw new HttpError(422, `Role for ${email}: owner or editor.`);
          if (seen.has(email)) continue;
          seen.add(email);
          list.push({ email, name, role: a.role });
        }
        await DB.batch([
          DB.prepare("DELETE FROM admins"),
          DB.prepare("INSERT INTO admins (email, name, role) SELECT json_extract(value, '$.email'), json_extract(value, '$.name'), json_extract(value, '$.role') FROM json_each(?)").bind(JSON.stringify(list))
        ]);
      }
      return { admins: await all(DB.prepare("SELECT email, name, role FROM admins ORDER BY name")), always_owner: String(env.OWNER_EMAIL || "").toLowerCase() };
    }
    if (path === "/tasks" || path.startsWith("/tasks/")) return tasks(request, env, me, url, path, m);
    if (path === "/push" && (m === "GET" || m === "POST")) {
      if (!owner) throw new HttpError(403, "Only an owner can push the beta to the main site.");
      if (m === "POST") {
        const id = `P${stamp(now())}-${randomHex(4)}`;
        try {
          await DB.prepare("INSERT INTO pushes (id, requested_name, requested_email, role, requested_at) VALUES (?, ?, ?, ?, ?)").bind(id, me.name, me.email, me.role, iso()).run();
        } catch (e) {
          if (/UNIQUE|constraint/i.test(String(e?.message))) throw new HttpError(409, "A push is already waiting to be sent.");
          throw e;
        }
        ctx?.waitUntil?.(nudge(env, "push").catch(() => {
        }));
        return { id, status: 201 };
      }
      const last = await DB.prepare("SELECT * FROM pushes ORDER BY requested_at DESC LIMIT 1").first();
      return { last: last ? pushOut(last, true) : null };
    }
    throw new HttpError(404, "Not found.");
  }
  const TASK_COLS = "id, title, record_kind, record_id, record_name, gap, status, assigned_email, assigned_name, created_name, created, updated, updated_name, note, reason, entry_id";
  const taskOut = (t, me, notes = []) => ({
    id: t.id,
    title: t.title,
    mine: !!me && t.assigned_email === me.email,
    record: t.record_id ? { kind: t.record_kind, id: t.record_id, name: t.record_name || t.record_id } : null,
    gap: t.gap || "",
    status: t.status,
    assigned_to: t.assigned_email ? { name: t.assigned_name } : null,
    created_by: { name: t.created_name },
    created: t.created,
    updated: t.updated,
    updated_by: { name: t.updated_name },
    note: t.note || "",
    notes,
    reason: t.reason || "",
    entry_id: t.entry_id || ""
  });
  const RECORD = /^(DIR|FILM)-\d{4,}$/;
  async function withNotes(DB, rows, me) {
    if (!rows.length) return [];
    const notes = await all(DB.prepare("SELECT task_id, by_name, at, text FROM task_notes WHERE task_id IN (SELECT value FROM json_each(?)) ORDER BY at").bind(JSON.stringify(rows.map((t) => t.id))));
    const by = /* @__PURE__ */ new Map();
    for (const n of notes) {
      if (!by.has(n.task_id)) by.set(n.task_id, []);
      by.get(n.task_id).push({ by: n.by_name, at: n.at, text: n.text });
    }
    return rows.map((t) => taskOut(t, me, by.get(t.id) || []));
  }
  async function oneTask(DB, id, me) {
    const t = await DB.prepare(`SELECT ${TASK_COLS} FROM tasks WHERE id = ?`).bind(id).first();
    return t ? (await withNotes(DB, [t], me))[0] : null;
  }
  async function taskList(env, me, before) {
    const DB = env.DB;
    const week = new Date(now() - 7 * 864e5).toISOString();
    const [counts, live, done] = await DB.batch([
      DB.prepare(`SELECT SUM(status = 'open') AS open, SUM(status = 'in_hand') AS in_hand, SUM(status IN ${LIVE_SQL}) AS live,
          SUM(status = 'done' AND updated >= ?) AS done_week, SUM(status = 'done') AS done, SUM(assigned_email = ? AND status IN ${LIVE_SQL}) AS mine FROM tasks`).bind(week, me.email),
      DB.prepare(`SELECT ${TASK_COLS} FROM tasks WHERE status IN ${LIVE_SQL} ORDER BY updated DESC LIMIT 501`),
      DB.prepare(`SELECT ${TASK_COLS} FROM tasks WHERE status = 'done' AND (? IS NULL OR updated < ?) ORDER BY updated DESC LIMIT 101`).bind(before, before)
    ]);
    const c = counts.results[0] || {};
    const liveRows = live.results.slice(0, 500), doneRows = done.results.slice(0, 100);
    const list = await withNotes(DB, [...liveRows, ...doneRows], me);
    return {
      tasks: list,
      me: { name: me.name, role: me.role },
      counts: { open: c.open || 0, in_hand: c.in_hand || 0, live: c.live || 0, done_this_week: c.done_week || 0, done: c.done || 0, mine: c.mine || 0 },
      more_live: live.results.length > 500,
      more_done: done.results.length > 100,
      next_before: done.results.length > 100 ? doneRows[doneRows.length - 1].updated : ""
    };
  }
  async function tasks(request, env, me, url, path, m) {
    const DB = env.DB, at = iso(), owner = me.role === "owner";
    const newId = () => `T${stamp(now())}-${randomHex(4)}`;
    const wl = Object.fromEntries((schema.worklists || []).map((w) => [w.key, w]));
    if (path === "/tasks" && m === "GET") return taskList(env, me, url.searchParams.get("before") || null);
    if (path === "/tasks" && m === "POST") {
      const b = await readBody(request);
      const title = String(b.title || "").trim();
      if (!title || title.length > 200 || /[\r\n]/.test(title)) throw new HttpError(422, "Write the task in one line (up to 200 characters).");
      let rec = [null, null, null];
      if (b.record) {
        const id2 = String(b.record.id || "");
        if (!RECORD.test(id2)) throw new HttpError(422, "The record is not one on the atlas.");
        rec = [id2.startsWith("DIR") ? "filmmaker" : "film", id2, String(b.record.name || "").slice(0, 200)];
      }
      const gap = String(b.gap || "");
      if (gap && !wl[gap]) throw new HttpError(422, "Unknown work list.");
      let assigned = [null, null];
      if (b.assign_to) {
        if (!owner) throw new HttpError(403, "Only an owner can give a task to someone.");
        const a = await adminByEmail(env, b.assign_to);
        assigned = [a.email, a.name];
      }
      const id = newId();
      try {
        await DB.prepare(`INSERT INTO tasks (id, title, record_kind, record_id, record_name, gap, status, assigned_email, assigned_name,
            created_email, created_name, created, updated, updated_name, note) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).bind(id, title, ...rec, gap, assigned[0] ? "in_hand" : "open", ...assigned, me.email, me.name, at, at, me.name, String(b.note || "").slice(0, 1e3)).run();
      } catch (e) {
        if (/UNIQUE|constraint/i.test(String(e?.message))) throw new HttpError(409, "That record already has a task.");
        throw e;
      }
      return { task: await oneTask(DB, id, me), status: 201 };
    }
    if (path === "/tasks/take" && m === "POST") {
      const b = await readBody(request);
      const w = wl[b.list];
      if (!w) throw new HttpError(422, "Unknown work list.");
      const want = Math.max(1, Math.min(10, Number(b.count) || 10));
      const [doc, liveRows] = await DB.batch([
        DB.prepare("SELECT body FROM documents WHERE name = ?").bind(`worklist:${w.key}`),
        DB.prepare(`SELECT record_id FROM tasks WHERE record_id IS NOT NULL AND status IN ${LIVE_SQL}`)
      ]);
      const list = doc.results[0] ? JSON.parse(doc.results[0].body) : [];
      let live = new Set(liveRows.results.map((r) => r.record_id));
      const tried = /* @__PURE__ */ new Set(), made = [];
      for (let round = 0, fresh = true; round < 9 && made.length < want; round++) {
        const free = list.filter(([rid]) => !live.has(rid) && !tried.has(rid));
        if (!free.length) {
          if (fresh) break;
          live = new Set((await all(DB.prepare(`SELECT record_id FROM tasks WHERE record_id IS NOT NULL AND status IN ${LIVE_SQL}`))).map((r) => r.record_id));
          fresh = true;
          continue;
        }
        fresh = false;
        const need = want - made.length;
        const tryRows = free.slice(0, need).map(([rid, name], n) => [`${newId()}${n}`, rid, name]);
        tryRows.forEach((x) => tried.add(x[1]));
        const got = await all(DB.prepare(`INSERT OR IGNORE INTO tasks (id, title, record_kind, record_id, record_name, gap, status, assigned_email, assigned_name,
              created_email, created_name, created, updated, updated_name)
            SELECT json_extract(value, '$[0]'), ?, ?, json_extract(value, '$[1]'), json_extract(value, '$[2]'), ?, 'in_hand', ?, ?, ?, ?, ?, ?, ?
            FROM json_each(?) ORDER BY key LIMIT ? RETURNING ${TASK_COLS}`).bind(w.task, w.of, w.key, me.email, me.name, me.email, me.name, at, at, me.name, JSON.stringify(tryRows), need));
        const order = new Map(tryRows.map((x, n) => [x[0], n]));
        made.push(...got.sort((x, y) => order.get(x.id) - order.get(y.id)));
      }
      return { tasks: made.slice(0, want).map((t) => taskOut(t, me)) };
    }
    const mm = /^\/tasks\/(T\d{14}-[0-9a-f]{6,}[0-9]*)$/.exec(path);
    if (mm && m === "PATCH") {
      const id = mm[1];
      const b = await readBody(request);
      const isOwner = owner ? 1 : 0;
      const set = "updated = ?, updated_name = ?";
      let r;
      switch (b.action) {
        case "take":
          r = await DB.prepare(`UPDATE tasks SET assigned_email = ?, assigned_name = ?, status = CASE WHEN status = 'open' THEN 'in_hand' ELSE status END, ${set}
              WHERE id = ? AND (assigned_email IS NULL OR assigned_email = ?) AND status <> 'done'`).bind(me.email, me.name, at, me.name, id, me.email).run();
          break;
        case "release":
          r = await DB.prepare(`UPDATE tasks SET assigned_email = NULL, assigned_name = NULL, status = CASE WHEN status = 'in_hand' THEN 'open' ELSE status END, ${set}
              WHERE id = ? AND status <> 'done' AND assigned_email IS NOT NULL AND (assigned_email = ? OR ? = 1)`).bind(at, me.name, id, me.email, isOwner).run();
          break;
        case "note": {
          const text = String(b.note || "").trim();
          if (!text || text.length > 1e3) throw new HttpError(422, "Write the note (up to 1,000 characters).");
          const [u] = await DB.batch([
            DB.prepare(`UPDATE tasks SET note = ?, ${set} WHERE id = ?`).bind(text, at, me.name, id),
            DB.prepare("INSERT INTO task_notes (task_id, by_name, at, text) SELECT id, ?, ?, ? FROM tasks WHERE id = ?").bind(me.name, at, text, id)
          ]);
          r = u;
          break;
        }
        case "done":
          r = await DB.prepare(`UPDATE tasks SET status = 'done', ${set} WHERE id = ? AND record_id IS NULL AND status <> 'done' AND (assigned_email = ? OR ? = 1)`).bind(at, me.name, id, me.email, isOwner).run();
          break;
        case "assign": {
          if (!owner) throw new HttpError(403, "Only an owner can give a task to someone.");
          const a = await adminByEmail(env, b.to);
          r = await DB.prepare(`UPDATE tasks SET assigned_email = ?, assigned_name = ?, status = CASE WHEN status = 'open' THEN 'in_hand' ELSE status END, ${set}
              WHERE id = ? AND status <> 'done'`).bind(a.email, a.name, at, me.name, id).run();
          break;
        }
        default:
          throw new HttpError(400, "Unknown action.");
      }
      if (!r.meta.changes) {
        const t = await DB.prepare("SELECT status, assigned_email, assigned_name, record_id FROM tasks WHERE id = ?").bind(id).first();
        if (!t) throw new HttpError(404, "No such task.");
        if (t.status === "done") throw new HttpError(409, "This task is done.");
        if (b.action === "take") throw new HttpError(409, `${t.assigned_name} has this task.`);
        if (b.action === "done" && t.record_id) throw new HttpError(409, "A task on a record is done when its entry is on the beta.");
        if (b.action === "release" && !t.assigned_email) throw new HttpError(409, "Nobody has this task.");
        throw new HttpError(403, b.action === "release" ? "Only the person who has it, or an owner, can give it back." : "Take the task first.");
      }
      return { task: await oneTask(DB, id, me) };
    }
    throw new HttpError(404, "Not found.");
  }
  async function adminByEmail(env, email) {
    const e = String(email || "").trim().toLowerCase();
    const a = await env.DB.prepare("SELECT email, name FROM admins WHERE email = ?").bind(e).first();
    if (a) return a;
    if (e && e === String(env.OWNER_EMAIL || "").toLowerCase()) return { name: "Atlas owner", email: e };
    throw new HttpError(422, "That person is not on the list of administrators.");
  }
  function cors(request, env) {
    const origin = request.headers.get("origin");
    if (!origin) return { ok: true, headers: {} };
    const allowed = String(env.ALLOWED_ORIGINS || "").split(",").map((s) => s.trim()).filter(Boolean);
    if (!allowed.includes(origin)) return { ok: false, headers: { Vary: "Origin" } };
    return { ok: true, headers: {
      "Access-Control-Allow-Origin": origin,
      Vary: "Origin",
      "Access-Control-Allow-Headers": "Authorization, Content-Type",
      "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, OPTIONS",
      "Access-Control-Max-Age": "600"
    } };
  }
  return {
    async scheduled(event, env, ctx) {
      ctx?.waitUntil?.(scheduled(env).catch(() => {
      }));
    },
    runScheduled: scheduled,
    async fetch(request, env, ctx) {
      const c = cors(request, env);
      const json = (status, body) => new Response(JSON.stringify(body), {
        status,
        headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...c.headers }
      });
      if (!c.ok) return json(403, { error: "This address may not use the entry area." });
      if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: c.headers });
      try {
        const out = await route(request, env, ctx);
        const status = out.status || 200;
        delete out.status;
        return json(status, out);
      } catch (e) {
        if (e instanceof HttpError) return json(e.status, { error: e.message });
        return json(500, { error: "Something went wrong. Try again." });
      }
    }
  };
}

// worker/main.js
var main_default = makeWorker(schema_default);
export {
  main_default as default
};
