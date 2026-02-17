# Viral respiratory pathogen: guided tour

## Model overview

This page is a static scrollytelling walkthrough of a viral respiratory pathogen model. Each section below is a self-contained interactive panel driven by its own store instance (e.g. `viral_respiratory:1`, `viral_respiratory:2`, etc).

The model tracks disease progression through the exposed and infectious states, with additional pathways for hospitalisation and death. Outputs shown here include daily infections, hospital admissions and deaths.

### Interactive Element: Epidemic progression (seeding)

The model is seeded via an **importation rate** parameter (`A0_importations_per_day`). Increase importations to trigger earlier and larger outbreaks.

![](media/image2.png)

{{< wodin-run store="viral_respiratory:1" vars="daily_infections,daily_hospital_admissions,daily_deaths" hideRunButton=true hideDownloadButton=true >}}

{{< wodin-par store="viral_respiratory:1" par="A0_importations_per_day" title="Importations per day" min=0 max=50 step=1 >}}

## Transmission: exploring R₀

The basic reproduction number (R₀) controls how quickly transmission grows. Adjust R₀ and see how the epidemic curve changes.

{{< wodin-run store="viral_respiratory:2" vars="daily_infections" hideRunButton=true hideDownloadButton=true >}}

{{< wodin-par store="viral_respiratory:2" par="A1_R0" title="R₀" min=0 max=8 step=0.1 >}}

## Severity: hospital admissions and deaths

Severity is driven by age-specific infection fatality rates (IFR). This section exposes IFR parameters and shows downstream impacts on hospital admissions and deaths.

{{< wodin-run store="viral_respiratory:3" vars="daily_infections,daily_hospital_admissions,daily_deaths" hideRunButton=true hideDownloadButton=true >}}

{{< wodin-par store="viral_respiratory:3" par="A1_R0" title="R₀" min=0 max=8 step=0.1 >}}

{{< wodin-par store="viral_respiratory:3" par="A6_IFR_age_under_18" title="IFR (under 18)" min=0 max=0.02 step=0.0001 >}}

{{< wodin-par store="viral_respiratory:3" par="A7_IFR_age_18_65" title="IFR (18–65)" min=0 max=0.05 step=0.0001 >}}

{{< wodin-par store="viral_respiratory:3" par="A8_IFR_age_over_65" title="IFR (65+)" min=0 max=0.2 step=0.001 >}}

## Non-pharmaceutical interventions (NPIs)

NPIs reduce transmission, contacts, and importations after they are introduced. Adjust these controls to explore how interventions reshape epidemic trajectories.

{{< wodin-run store="viral_respiratory:4" vars="daily_infections,daily_hospital_admissions" hideRunButton=true hideDownloadButton=true >}}

{{< wodin-par store="viral_respiratory:4" par="B0_npi_delay_after_first_hospitalisation" title="NPI delay (days)" min=0 max=60 step=1 >}}

{{< wodin-par store="viral_respiratory:4" par="B1_reduction_in_transmission_among_contacts" title="Masks / transmission reduction" min=0 max=1 step=0.01 >}}

{{< wodin-par store="viral_respiratory:4" par="B2a_reduction_in_contacts_under_18" title="School contacts reduction" min=0 max=1 step=0.01 >}}

{{< wodin-par store="viral_respiratory:4" par="B2b_reduction_in_contacts_18_65" title="Work contacts reduction" min=0 max=1 step=0.01 >}}

{{< wodin-par store="viral_respiratory:4" par="B2c_reduction_in_contacts_over_65" title="Retired contacts reduction" min=0 max=1 step=0.01 >}}

{{< wodin-par store="viral_respiratory:4" par="B3a_proportion_isolating_after_symptoms" title="Self-isolation after symptoms" min=0 max=1 step=0.01 >}}

{{< wodin-par store="viral_respiratory:4" par="B4_reduction_in_importations" title="Border controls (importations reduction)" min=0 max=1 step=0.01 >}}

## Sensitivity analysis

Sensitivity analysis explores how uncertainty in key parameters propagates to uncertainty in outputs.

{{< wodin-sens store="viral_respiratory:5" vars="daily_infections,daily_deaths" hideDownloadButton=true >}}

{{< wodin-par store="viral_respiratory:5" par="A1_R0" title="R₀" min=0 max=8 step=0.1 >}}

{{< wodin-par store="viral_respiratory:5" par="B1_reduction_in_transmission_among_contacts" title="Masks / transmission reduction" min=0 max=1 step=0.01 >}}
