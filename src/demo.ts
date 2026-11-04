import { emptyPerson, emptyTree, type FamilyTree, type Person } from "./model";

// Fictional people. No personal information from the user's spreadsheet is bundled.
export function demoTree(): FamilyTree {
  const tree = emptyTree("Familia Rivera");
  const person = (
    id: string,
    name: string,
    lastName1: string,
    lastName2: string,
    year: number,
    parents: string[] = [],
    more: Partial<Person> = {},
  ): Person => ({
    ...emptyPerson(id),
    name,
    lastName1,
    lastName2,
    birth: { year },
    parents,
    birthCountry: "España",
    ...more,
  });
  tree.people = [
    person("antonio", "Antonio", "Rivera", "Soler", 1932, [], {
      death: { year: 2014 },
      birthPlace: "Granada",
      profession: "Carpintero",
      stories:
        "Siempre había un lugar más en su mesa. Le gustaba enseñar a sus nietos a trabajar la madera.",
    }),
    person("carmen", "Carmen", "Vidal", "Torres", 1936, [], {
      birthPlace: "Granada",
      profession: "Maestra",
      stories:
        "Guardaba las cartas de toda la familia en una caja de lata azul.",
    }),
    person("manuel", "Manuel", "López", "García", 1934, [], {
      death: { year: 2019 },
      birthPlace: "Sevilla",
      profession: "Músico",
    }),
    person("elena", "Elena", "Ruiz", "Moreno", 1938, [], {
      birthPlace: "Córdoba",
    }),
    person("javier", "Javier", "Rivera", "Vidal", 1961, ["antonio", "carmen"], {
      birthPlace: "Madrid",
      profession: "Arquitecto",
    }),
    person("isabel", "Isabel", "López", "Ruiz", 1964, ["manuel", "elena"], {
      birthPlace: "Sevilla",
      profession: "Profesora de literatura",
      studies1: "Filología hispánica",
    }),
    person("lucia", "Lucía", "Rivera", "Vidal", 1967, ["antonio", "carmen"], {
      birthPlace: "Granada",
      profession: "Fotógrafa",
    }),
    person("pablo", "Pablo", "Martín", "Sanz", 1965, [], {
      birthPlace: "Valencia",
    }),
    person("mateo", "Mateo", "Rivera", "López", 1992, ["javier", "isabel"], {
      birth: { day: 14, month: 5, year: 1992 },
      birthPlace: "Madrid",
      profession: "Diseñador",
      studies1: "Diseño gráfico",
      stories: "Recopila las recetas y fotografías de la familia.",
    }),
    person("sofia", "Sofía", "Castro", "Ríos", 1993, [], {
      birthPlace: "Barcelona",
      profession: "Bióloga",
    }),
    person("clara", "Clara", "Rivera", "López", 1996, ["javier", "isabel"], {
      birthPlace: "Madrid",
      profession: "Ilustradora",
    }),
    person("leo", "Leo", "Martín", "Rivera", 1995, ["lucia", "pablo"], {
      birthPlace: "Valencia",
    }),
    person("olivia", "Olivia", "Rivera", "Castro", 2021, ["mateo", "sofia"], {
      birthPlace: "Madrid",
    }),
    person("nicolas", "Nicolás", "Rivera", "Castro", 2024, ["mateo", "sofia"], {
      birthPlace: "Madrid",
    }),
  ];
  tree.partnerships = [
    ["antonio", "carmen"],
    ["manuel", "elena"],
    ["javier", "isabel"],
    ["lucia", "pablo"],
    ["mateo", "sofia"],
  ].map(([a, b]) => ({
    id: `${a}-${b}`,
    a,
    b,
    status: "married",
    date: {},
    notes: "",
  }));
  tree.description = "";
  tree.isDemo = true;
  return tree;
}
