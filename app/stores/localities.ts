import type { RouteLocation } from "vue-router";
import type {
  AgeOverlapFilter,
  GeomFilter,
  IdListFilter,
  RangeFilter,
  StringIdListFilter,
  TextListFilter,
} from "~/composables/useFilter";
import { z } from "zod";

export const LOCALITY_MAX_AGE = 4567;
export const LOCALITY_ATTACHMENT_JOIN = "{!join from=id_l fromIndex=locality to=locality_id}";

export const useLocalities = defineStore(
  "localities",
  () => {
    const resultsCount = ref(0);

    const {
      query,
      options,
      headers,
      solrQuery,
      handleHeadersReset,
      handleHeadersChange,
      solrSort,
      routeQueryOptionsSchema,
      stateToQueryParamsSchema: optionsStateToQueryParamsSchema,
      reset: resetDataTable,
    } = useDataTable({
      initOptions: LOCALITY.options,
      initHeaders: HEADERS_LOCALITY,
    });

    const { filters, solrFilters: fieldFilters, reset: resetFieldFilters } = useFilters({
      name: {
        value: [],
        type: "textList",
        lookup: "contains",
        fields: ["locality", "locality_en"],
      } as TextListFilter,
      country: {
        value: [],
        type: "idList",
        fields: ["country_id"],
        tag: "country",
      } as IdListFilter,
      reference: {
        value: [],
        type: "idList",
        fields: ["locality_references_kws"],
        tag: "references",
        alphaNumeric: true,
        lookup: "endswith",
      } as StringIdListFilter,
      hasImage: {
        value: [null, null],
        type: "range",
        fields: ["related_images"],
      } as RangeFilter,
      geometry: {
        type: "geom",
        value: null,
        fields: ["latlong"],
      } as GeomFilter,
      stratigraphyAge: {
        value: [null, null],
        type: "ageOverlap",
        fields: ["age_base", "age_top"],
      } as AgeOverlapFilter,
    }, { hasImage: LOCALITY_PHOTO_COUNT });

    const hasGraphs = ref(false);
    const depth = "(depth:[* TO *] OR depth_interval:[* TO *])";
    const graphSources = [
      ["sample_data", depth],
      ["analysis_results", `${depth} AND method_id:[* TO *] AND parameter_id:[* TO *]`],
      ["attachment", "uuid_filename:*.las"],
    ];
    function graphFilter(target: "id_l" | "locality_id") {
      return graphSources.map(([core, query]) => `_query_:"{!join from=locality_id fromIndex=${core} to=${target}}${query}"`).join(" OR ");
    }
    const solrFilters = computed(() => hasGraphs.value
      ? [...fieldFilters.value, graphFilter("id_l")]
      : fieldFilters.value);

    const imageFilters = computed(() => {
      const joined = fieldFilters.value.map(filter => typeof filter === "string"
        ? LOCALITY_ATTACHMENT_JOIN + filter
        : Object.fromEntries(Object.entries(filter).map(([key, value]) => [key, LOCALITY_ATTACHMENT_JOIN + value])));
      if (hasGraphs.value)
        joined.push(graphFilter("locality_id"));
      return joined;
    });

    function resetFilters() {
      resetFieldFilters();
      hasGraphs.value = false;
    }

    const routeQueryFiltersSchema = z.object({
      name: textParamParser,
      country: idParamParser(","),
      hasGraphs: booleanParamParser,
      hasImage: rangeParamParser,
      stratigraphyAge: z.string()
        .regex(/^(?:\*|\d+(?:\.\d+)?)-(?:\*|\d+(?:\.\d+)?)$/)
        .pipe(rangeParamParser)
        .refine(bounds => bounds.every(value => value === null || value <= LOCALITY_MAX_AGE))
        .catch(() => [null, null] as [null, null]),
      reference: idParamParser(";"),
      geometry: geometryParamParser,
    });

    const routeQuerySchema = routeQueryOptionsSchema.merge(
      routeQueryFiltersSchema,
    );

    function setStateFromQueryParams(route: RouteLocation) {
      const params = routeQuerySchema.parse(route.query);

      options.value.page = params.page;
      options.value.itemsPerPage = params.itemsPerPage;
      options.value.sortBy = route.query.sortBy === undefined
        ? [...LOCALITY.options.sortBy]
        : params.sortBy;

      query.value = params.q;
      hasGraphs.value = params.hasGraphs;

      Object.entries(filters.value).forEach(([key, filter]) => {
        filter.value = params[key as keyof typeof filters.value];
      });
    }

    const filtersStateToQueryParamsSchema = z.object({
      q: stringValueParser,
      name: stringArrayValueParser,
      country: idValueParser(","),
      hasGraphs: booleanValueParser,
      hasImage: rangeValueParser,
      reference: idValueParser(";"),
      stratigraphyAge: rangeValueParser,
      geometry: geometryValueParser,
    });

    const stateToQueryParamsSchema = optionsStateToQueryParamsSchema.merge(
      filtersStateToQueryParamsSchema,
    );

    function getQueryParams() {
      return stateToQueryParamsSchema.parse({
        q: query.value,
        name: filters.value.name.value,
        country: filters.value.country.value,
        hasGraphs: hasGraphs.value,
        hasImage: filters.value.hasImage.value,
        stratigraphyAge: filters.value.stratigraphyAge.value,
        reference: filters.value.reference.value,
        geometry: filters.value.geometry.value,
        page: options.value.page,
        itemsPerPage: options.value.itemsPerPage,
        sortBy: options.value.sortBy,
      });
    }

    return {
      query,
      solrQuery,
      filters,
      hasGraphs,
      solrFilters,
      imageFilters,
      solrSort,
      headers,
      handleHeadersChange,
      handleHeadersReset,
      options,
      setStateFromQueryParams,
      getQueryParams,
      resultsCount,
      resetFilters,
      resetDataTable,
    };
  },
  {
    persist: {
      pick: [
        "options",
        "filters",
        "headers",
        "query",
      ],
      storage: piniaPluginPersistedstate.sessionStorage(),
    },
  },
);
