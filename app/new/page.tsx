"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { DinnerFields, type DinnerFieldValues } from "@/components/dinner-fields";
import { PageHeader } from "@/components/page-header";
import { useToast } from "@/components/toast";
import { addWorkspace, useAppState } from "@/lib/store";
import { blankWorkspace } from "@/lib/seed";
import { TOPIC_PRESETS } from "@/lib/presets";
import { nextSafeThursday, toISODate, uid } from "@/lib/utils";

function initialValues(count: number): DinnerFieldValues {
  return {
    name: `The Close Table, Vol. ${count + 1}`,
    topic: TOPIC_PRESETS[2].label,
    topicPresetId: TOPIC_PRESETS[2].id,
    date: nextSafeThursday(toISODate(new Date()), 42),
    time: "19:00",
    city: "New York",
    seats: 12,
    budget: 9000,
    audience: "Mixed",
    hostName: "",
    hostRole: "Chief Financial Officer",
    hostFirm: "",
  };
}

export default function NewDinnerPage() {
  const state = useAppState();
  const router = useRouter();
  const toast = useToast();
  const count = state?.order.length ?? 1;
  const [values, setValues] = React.useState<DinnerFieldValues>(() => initialValues(count));

  const create = (e: React.FormEvent) => {
    e.preventDefault();
    if (!values.name.trim() || !values.topic.trim()) {
      toast("Give the dinner a name and a topic first.", "warning");
      return;
    }
    const id = uid("dinner");
    const ws = blankWorkspace({
      ...values,
      id,
      volume: count + 1,
      stepApprovals: {},
      createdAt: new Date().toISOString(),
    });
    addWorkspace(ws);
    toast("New dinner created. Next: sharpen the topic.");
    router.push("/plan");
  };

  return (
    <div>
      <PageHeader title="New dinner" description="Start a fresh dinner. Sample venues are included so you can rank them right away; bring your own guest list as a CSV or use the sample list." />
      <form onSubmit={create}>
        <Card>
          <CardContent className="pt-5">
            <DinnerFields value={values} onChange={(patch) => setValues((v) => ({ ...v, ...patch }))} idPrefix="new" />
            <div className="mt-6 flex flex-col-reverse gap-2 border-t border-line pt-5 sm:flex-row sm:justify-end">
              <Button variant="outline" onClick={() => router.back()}>
                Cancel
              </Button>
              <Button type="submit">
                Create dinner <ArrowRight aria-hidden />
              </Button>
            </div>
          </CardContent>
        </Card>
      </form>
    </div>
  );
}
