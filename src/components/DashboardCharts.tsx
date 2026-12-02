"use client";

import React from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { Card } from "@/components/ui/primitives";

const PIE_COLORS = ["#2563EB", "#38BDF8", "#16A34A", "#F59E0B", "#64748B", "#0B1F3A"];

export function DashboardCharts({
  byCategory,
  byBrand,
}: {
  byCategory: { name: string; Available: number; Assigned: number; Faulty: number }[];
  byBrand: { name: string; value: number }[];
}) {
  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
      <Card className="p-5 lg:col-span-2">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-[#172033] dark:text-white">
              Equipment Distribution by Category
            </h3>
            <p className="text-xs text-[#64748B] dark:text-slate-400">
              Available vs. Assigned vs. Faulty quantities
            </p>
          </div>
        </div>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={byCategory}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="name" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="Available" fill="#16A34A" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Assigned" fill="#2563EB" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Faulty" fill="#DC2626" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <Card className="p-5">
        <div className="mb-4">
          <h3 className="text-sm font-semibold text-[#172033] dark:text-white">
            Equipment by Brand
          </h3>
          <p className="text-xs text-[#64748B] dark:text-slate-400">
            Top hardware manufacturers
          </p>
        </div>
        <div className="h-64 w-full">
          {byBrand.length === 0 ? (
            <div className="flex h-full items-center justify-center text-xs text-[#64748B]">
              No brand inventory recorded yet.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={byBrand}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={48}
                  outerRadius={80}
                  paddingAngle={3}
                >
                  {byBrand.map((_, i) => (
                    <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>
      </Card>
    </div>
  );
}
