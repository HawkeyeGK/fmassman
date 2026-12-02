using fmassman.Shared;
using Newtonsoft.Json;
using Newtonsoft.Json.Linq;

namespace fmassman.Tests
{
    // Writes the golden fixture for the FM27 TypeScript port (docs/FM27-DESIGN.md, section 5).
    // It runs the FM26 PlayerAnalyzer and RoleFitCalculator with the real roles.json over a few
    // hand-made players and records the results. This branch is never merged.
    //
    // RoleFitCalculator keeps its roles in a static cache that other test classes also set while
    // running in parallel. This collection disables parallelization, so xUnit runs this test on its
    // own after the parallel tests, and nothing can swap the cache mid-run.
    [CollectionDefinition(nameof(GoldenFixtureCollection), DisableParallelization = true)]
    public class GoldenFixtureCollection { }

    [Collection(nameof(GoldenFixtureCollection))]
    public class GoldenFixtureTests
    {
        private static readonly string[] Technical =
            { "Crossing", "Dribbling", "Finishing", "FirstTouch", "Heading", "LongShots", "Marking", "Passing", "Tackling", "Technique" };
        private static readonly string[] SetPieces =
            { "Corners", "FreeKickTaking", "LongThrows", "PenaltyTaking" };
        private static readonly string[] Mental =
            { "Aggression", "Anticipation", "Bravery", "Composure", "Concentration", "Decisions", "Determination",
              "Flair", "Leadership", "OffTheBall", "Positioning", "Teamwork", "Vision", "WorkRate" };
        private static readonly string[] Physical =
            { "Acceleration", "Agility", "Balance", "JumpingReach", "NaturalFitness", "Pace", "Stamina", "Strength" };
        private static readonly string[] Goalkeeping =
            { "AerialReach", "CommandOfArea", "Communication", "Eccentricity", "Handling", "Kicking", "OneOnOnes",
              "Punching", "Reflexes", "RushingOut", "Throwing" };

        private static IEnumerable<string> AllAttributes =>
            Technical.Concat(SetPieces).Concat(Mental).Concat(Physical).Concat(Goalkeeping);

        [Fact]
        public void GenerateGoldenFixture_WritesAnalyzerResultsForSamplePlayers()
        {
            var repoRoot = FindRepoRoot();
            var roles = JsonConvert.DeserializeObject<List<RoleDefinition>>(
                File.ReadAllText(Path.Combine(repoRoot, "fmassman.Shared", "roles.json")))!;
            RoleFitCalculator.SetCache(roles);

            var samples = new (string Name, bool IsGoalkeeper, Dictionary<string, int> Attrs)[]
            {
                ("all 20s outfield", false, Uniform(20)),
                ("all 10s outfield", false, Uniform(10)),
                ("all 1s outfield", false, Uniform(1)),
                ("mixed outfield", false, Mixed(seed: 3)),
                ("all 10s goalkeeper", true, Uniform(10)),
                ("mixed goalkeeper", true, Mixed(seed: 11)),
            };

            var analyzer = new PlayerAnalyzer();
            var players = new JArray();
            foreach (var (name, isGoalkeeper, attrs) in samples)
            {
                var analysis = analyzer.Analyze(ToSnapshot(attrs, isGoalkeeper));

                // Guard against another test swapping the static role cache mid-run.
                Assert.Equal(CountRoles(roles, "InPossession", isGoalkeeper), analysis.InPossessionFits.Count);
                Assert.Equal(CountRoles(roles, "OutPossession", isGoalkeeper), analysis.OutPossessionFits.Count);

                players.Add(new JObject
                {
                    ["name"] = name,
                    ["isGoalkeeper"] = isGoalkeeper,
                    ["attrs"] = JObject.FromObject(attrs),
                    ["expected"] = new JObject
                    {
                        ["speed"] = analysis.Speed,
                        ["dna"] = analysis.DNA,
                        ["aggressiveDefense"] = analysis.AggressiveDefense,
                        ["cautiousDefense"] = analysis.CautiousDefense,
                        ["directAttack"] = analysis.DirectAttack,
                        ["possessionAttack"] = analysis.PossessionAttack,
                        ["gegenpress"] = analysis.Gegenpress,
                        ["inPossession"] = Fits(analysis.InPossessionFits, roles, "InPossession"),
                        ["outPossession"] = Fits(analysis.OutPossessionFits, roles, "OutPossession"),
                    },
                });
            }

            var fixture = new JObject
            {
                ["source"] = "FM26 .NET PlayerAnalyzer and RoleFitCalculator at tag fm26-final (988dc65), " +
                             "with fmassman.Shared/roles.json. Scores are percentages to one decimal. " +
                             "Role fits are listed best first; ties keep roles.json order.",
                ["players"] = players,
            };

            var outPath = Path.Combine(repoRoot, "web", "src", "calc", "__fixtures__", "fm26-golden.json");
            Directory.CreateDirectory(Path.GetDirectoryName(outPath)!);
            File.WriteAllText(outPath, fixture.ToString(Formatting.Indented) + "\n");

            Assert.True(File.Exists(outPath));
            Assert.Equal(samples.Length, players.Count);
        }

        private static Dictionary<string, int> Uniform(int value) =>
            AllAttributes.ToDictionary(a => a, _ => value);

        // Deterministic spread over 1-20 so every attribute differs from its neighbours.
        private static Dictionary<string, int> Mixed(int seed) =>
            AllAttributes.Select((a, i) => (a, v: 1 + (i * 7 + seed) % 20)).ToDictionary(x => x.a, x => x.v);

        // FM26 treats a snapshot as a goalkeeper when Goalkeeping is set, and then reads First Touch
        // and Passing from it. FM27 has all 47 attributes for everyone, so both copies get the same value.
        private static PlayerSnapshot ToSnapshot(Dictionary<string, int> a, bool isGoalkeeper) => new()
        {
            Technical = new TechnicalAttributes
            {
                Crossing = a["Crossing"], Dribbling = a["Dribbling"], Finishing = a["Finishing"],
                FirstTouch = a["FirstTouch"], Heading = a["Heading"], LongShots = a["LongShots"],
                Marking = a["Marking"], Passing = a["Passing"], Tackling = a["Tackling"], Technique = a["Technique"],
            },
            SetPieces = new SetPieceAttributes
            {
                Corners = a["Corners"], FreeKickTaking = a["FreeKickTaking"],
                LongThrows = a["LongThrows"], PenaltyTaking = a["PenaltyTaking"],
            },
            Mental = new MentalAttributes
            {
                Aggression = a["Aggression"], Anticipation = a["Anticipation"], Bravery = a["Bravery"],
                Composure = a["Composure"], Concentration = a["Concentration"], Decisions = a["Decisions"],
                Determination = a["Determination"], Flair = a["Flair"], Leadership = a["Leadership"],
                OffTheBall = a["OffTheBall"], Positioning = a["Positioning"], Teamwork = a["Teamwork"],
                Vision = a["Vision"], WorkRate = a["WorkRate"],
            },
            Physical = new PhysicalAttributes
            {
                Acceleration = a["Acceleration"], Agility = a["Agility"], Balance = a["Balance"],
                JumpingReach = a["JumpingReach"], NaturalFitness = a["NaturalFitness"], Pace = a["Pace"],
                Stamina = a["Stamina"], Strength = a["Strength"],
            },
            Goalkeeping = !isGoalkeeper ? null : new GoalkeepingAttributes
            {
                AerialReach = a["AerialReach"], CommandOfArea = a["CommandOfArea"], Communication = a["Communication"],
                Eccentricity = a["Eccentricity"], FirstTouch = a["FirstTouch"], Handling = a["Handling"],
                Kicking = a["Kicking"], OneOnOnes = a["OneOnOnes"], Passing = a["Passing"], Punching = a["Punching"],
                Reflexes = a["Reflexes"], RushingOut = a["RushingOut"], Throwing = a["Throwing"],
            },
        };

        private static int CountRoles(List<RoleDefinition> roles, string phase, bool isGoalkeeper) =>
            roles.Count(r => r.Phase == phase && (r.Category == "Goalkeeper") == isGoalkeeper);

        // Role names repeat across categories, so each result is matched to its role id by
        // phase, category and name, which must be unique.
        private static JArray Fits(List<RoleFitResult> fits, List<RoleDefinition> roles, string phase)
        {
            var array = new JArray();
            foreach (var fit in fits)
            {
                var role = Assert.Single(roles, r => r.Phase == phase && r.Category == fit.Category && r.Name == fit.RoleName);
                array.Add(new JObject
                {
                    ["roleId"] = role.Id,
                    ["roleName"] = fit.RoleName,
                    ["category"] = fit.Category,
                    ["score"] = fit.Score,
                });
            }
            return array;
        }

        private static string FindRepoRoot()
        {
            var dir = new DirectoryInfo(AppContext.BaseDirectory);
            while (dir != null && !File.Exists(Path.Combine(dir.FullName, "fmassman.sln")))
            {
                dir = dir.Parent;
            }
            return dir?.FullName ?? throw new InvalidOperationException("fmassman.sln not found above the test output folder.");
        }
    }
}
