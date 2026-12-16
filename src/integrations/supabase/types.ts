export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      accounts: {
        Row: {
          active: boolean
          branch_id: string | null
          code: string | null
          created_at: string
          created_by: string | null
          holder: string | null
          id: string
          kind: string
          name: string
          notes: string | null
          opening_balance: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          branch_id?: string | null
          code?: string | null
          created_at?: string
          created_by?: string | null
          holder?: string | null
          id?: string
          kind?: string
          name: string
          notes?: string | null
          opening_balance?: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          branch_id?: string | null
          code?: string | null
          created_at?: string
          created_by?: string | null
          holder?: string | null
          id?: string
          kind?: string
          name?: string
          notes?: string | null
          opening_balance?: number
          updated_at?: string
        }
        Relationships: []
      }
      assembly_consumption: {
        Row: {
          branch_id: string | null
          component_id: string
          created_at: string
          id: string
          order_id: string
          qty: number
        }
        ComputedFields: never
        Insert: {
          branch_id?: string | null
          component_id: string
          created_at?: string
          id?: string
          order_id: string
          qty: number
        }
        Update: {
          branch_id?: string | null
          component_id?: string
          created_at?: string
          id?: string
          order_id?: string
          qty?: number
        }
        Relationships: []
      }
      assembly_lines: {
        Row: {
          component_id: string
          created_at: string
          id: string
          product_id: string
          qty: number
        }
        ComputedFields: never
        Insert: {
          component_id: string
          created_at?: string
          id?: string
          product_id: string
          qty: number
        }
        Update: {
          component_id?: string
          created_at?: string
          id?: string
          product_id?: string
          qty?: number
        }
        Relationships: []
      }
      audit_log: {
        Row: {
          action: string
          created_at: string
          id: number
          record_code: string | null
          record_id: string | null
          table_name: string
          user_email: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          id?: number
          record_code?: string | null
          record_id?: string | null
          table_name: string
          user_email?: string | null
          user_id?: string | null
        }
        Update: {
          action?: string
          created_at?: string
          id?: number
          record_code?: string | null
          record_id?: string | null
          table_name?: string
          user_email?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      bom_lines: {
        Row: {
          created_at: string
          id: string
          material_id: string
          product_id: string
          qty: number
          stage: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          material_id: string
          product_id: string
          qty: number
          stage?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          material_id?: string
          product_id?: string
          qty?: number
          stage?: string | null
        }
        Relationships: []
      }
      branches: {
        Row: {
          active: boolean
          code: string | null
          created_at: string
          created_by: string | null
          id: string
          kind: string
          manager_name: string | null
          name: string
          phone: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          code?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: string
          manager_name?: string | null
          name: string
          phone?: string | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          code?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: string
          manager_name?: string | null
          name?: string
          phone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      code_counters: {
        Row: {
          last_value: number
          prefix: string
        }
        ComputedFields: never
        Insert: {
          last_value?: number
          prefix: string
        }
        Update: {
          last_value?: number
          prefix?: string
        }
        Relationships: []
      }
      custom_orders: {
        Row: {
          agreed_price: number
          branch_id: string | null
          code: string | null
          color: string | null
          created_at: string
          created_by: string | null
          customer_id: string
          date: string
          delivery_date: string | null
          deposit_account_id: string | null
          deposit_amount: number
          id: string
          invoice_id: string | null
          measurements: string | null
          notes: string | null
          product_id: string | null
          production_order_id: string | null
          qty: number
          specs: string | null
          status: string
          title: string
          total_price: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          agreed_price?: number
          branch_id?: string | null
          code?: string | null
          color?: string | null
          created_at?: string
          created_by?: string | null
          customer_id: string
          date?: string
          delivery_date?: string | null
          deposit_account_id?: string | null
          deposit_amount?: number
          id?: string
          invoice_id?: string | null
          measurements?: string | null
          notes?: string | null
          product_id?: string | null
          production_order_id?: string | null
          qty?: number
          specs?: string | null
          status?: string
          title: string
          total_price?: number
          updated_at?: string
        }
        Update: {
          agreed_price?: number
          branch_id?: string | null
          code?: string | null
          color?: string | null
          created_at?: string
          created_by?: string | null
          customer_id?: string
          date?: string
          delivery_date?: string | null
          deposit_account_id?: string | null
          deposit_amount?: number
          id?: string
          invoice_id?: string | null
          measurements?: string | null
          notes?: string | null
          product_id?: string | null
          production_order_id?: string | null
          qty?: number
          specs?: string | null
          status?: string
          title?: string
          total_price?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "custom_orders_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "custom_orders_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "custom_orders_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "v_customer_balances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "custom_orders_deposit_account_id_fkey"
            columns: ["deposit_account_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "custom_orders_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "sales_invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "custom_orders_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "v_sales_invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "custom_orders_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "custom_orders_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_product_assembly_costs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "custom_orders_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_product_costs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "custom_orders_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_product_stage_costs"
            referencedColumns: ["base_id"]
          },
          {
            foreignKeyName: "custom_orders_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_product_stage_costs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "custom_orders_production_order_id_fkey"
            columns: ["production_order_id"]
            isOneToOne: false
            referencedRelation: "production_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "custom_orders_production_order_id_fkey"
            columns: ["production_order_id"]
            isOneToOne: false
            referencedRelation: "v_production_order_costs"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_appointments: {
        Row: {
          amount: number
          code: string | null
          created_at: string
          created_by: string | null
          customer_id: string
          date: string
          id: string
          invoice_id: string | null
          kind: string
          notes: string | null
          status: string
          time: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          code?: string | null
          created_at?: string
          created_by?: string | null
          customer_id: string
          date: string
          id?: string
          invoice_id?: string | null
          kind?: string
          notes?: string | null
          status?: string
          time?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          amount?: number
          code?: string | null
          created_at?: string
          created_by?: string | null
          customer_id?: string
          date?: string
          id?: string
          invoice_id?: string | null
          kind?: string
          notes?: string | null
          status?: string
          time?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      customer_receipts: {
        Row: {
          account_id: string
          amount: number
          code: string | null
          created_at: string
          created_by: string | null
          custom_order_id: string | null
          customer_id: string
          date: string
          id: string
          invoice_id: string | null
          notes: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          account_id: string
          amount: number
          code?: string | null
          created_at?: string
          created_by?: string | null
          custom_order_id?: string | null
          customer_id: string
          date?: string
          id?: string
          invoice_id?: string | null
          notes?: string | null
          updated_at?: string
        }
        Update: {
          account_id?: string
          amount?: number
          code?: string | null
          created_at?: string
          created_by?: string | null
          custom_order_id?: string | null
          customer_id?: string
          date?: string
          id?: string
          invoice_id?: string | null
          notes?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      customers: {
        Row: {
          active: boolean
          address: string | null
          branch_id: string | null
          code: string | null
          created_at: string
          created_by: string | null
          id: string
          name: string
          notes: string | null
          opening_balance: number
          phone: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          address?: string | null
          branch_id?: string | null
          code?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          notes?: string | null
          opening_balance?: number
          phone?: string | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          address?: string | null
          branch_id?: string | null
          code?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          notes?: string | null
          opening_balance?: number
          phone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      expense_types: {
        Row: {
          category: string | null
          code: string | null
          created_at: string
          created_by: string | null
          id: string
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          code?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          category?: string | null
          code?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      expenses: {
        Row: {
          account_id: string
          amount: number
          branch_id: string | null
          code: string | null
          created_at: string
          created_by: string | null
          date: string
          expense_type_id: string
          id: string
          notes: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          account_id: string
          amount: number
          branch_id?: string | null
          code?: string | null
          created_at?: string
          created_by?: string | null
          date?: string
          expense_type_id: string
          id?: string
          notes?: string | null
          updated_at?: string
        }
        Update: {
          account_id?: string
          amount?: number
          branch_id?: string | null
          code?: string | null
          created_at?: string
          created_by?: string | null
          date?: string
          expense_type_id?: string
          id?: string
          notes?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      loan_entries: {
        Row: {
          account_id: string
          amount: number
          code: string | null
          created_at: string
          created_by: string | null
          date: string
          id: string
          kind: string
          notes: string | null
          party_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          account_id: string
          amount: number
          code?: string | null
          created_at?: string
          created_by?: string | null
          date?: string
          id?: string
          kind: string
          notes?: string | null
          party_id: string
          updated_at?: string
        }
        Update: {
          account_id?: string
          amount?: number
          code?: string | null
          created_at?: string
          created_by?: string | null
          date?: string
          id?: string
          kind?: string
          notes?: string | null
          party_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      loan_parties: {
        Row: {
          active: boolean
          code: string | null
          created_at: string
          created_by: string | null
          id: string
          name: string
          notes: string | null
          opening_balance: number
          phone: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          code?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          notes?: string | null
          opening_balance?: number
          phone?: string | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          code?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          notes?: string | null
          opening_balance?: number
          phone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      material_categories: {
        Row: {
          code: string | null
          created_at: string
          created_by: string | null
          id: string
          name: string
          notes: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          notes?: string | null
          updated_at?: string
        }
        Update: {
          code?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          notes?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      material_issues: {
        Row: {
          branch_id: string | null
          code: string | null
          created_at: string
          created_by: string | null
          date: string
          id: string
          material_id: string
          notes: string | null
          qty: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          branch_id?: string | null
          code?: string | null
          created_at?: string
          created_by?: string | null
          date?: string
          id?: string
          material_id: string
          notes?: string | null
          qty: number
          updated_at?: string
        }
        Update: {
          branch_id?: string | null
          code?: string | null
          created_at?: string
          created_by?: string | null
          date?: string
          id?: string
          material_id?: string
          notes?: string | null
          qty?: number
          updated_at?: string
        }
        Relationships: []
      }
      materials: {
        Row: {
          active: boolean
          category_id: string | null
          code: string | null
          conversion_factor: number
          created_at: string
          created_by: string | null
          id: string
          image_url: string | null
          location: string | null
          min_qty: number
          name: string
          notes: string | null
          opening_qty: number
          packs: NonNullable<Json>
          purchase_unit_id: string | null
          stage: string | null
          tracking: string
          unit_cost: number
          updated_at: string
          usage_unit_id: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          category_id?: string | null
          code?: string | null
          conversion_factor?: number
          created_at?: string
          created_by?: string | null
          id?: string
          image_url?: string | null
          location?: string | null
          min_qty?: number
          name: string
          notes?: string | null
          opening_qty?: number
          packs?: NonNullable<Json>
          purchase_unit_id?: string | null
          stage?: string | null
          tracking?: string
          unit_cost?: number
          updated_at?: string
          usage_unit_id?: string | null
        }
        Update: {
          active?: boolean
          category_id?: string | null
          code?: string | null
          conversion_factor?: number
          created_at?: string
          created_by?: string | null
          id?: string
          image_url?: string | null
          location?: string | null
          min_qty?: number
          name?: string
          notes?: string | null
          opening_qty?: number
          packs?: NonNullable<Json>
          purchase_unit_id?: string | null
          stage?: string | null
          tracking?: string
          unit_cost?: number
          updated_at?: string
          usage_unit_id?: string | null
        }
        Relationships: []
      }
      product_categories: {
        Row: {
          code: string | null
          created_at: string
          created_by: string | null
          id: string
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          code?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      product_opening_stock: {
        Row: {
          branch_id: string | null
          created_at: string
          created_by: string | null
          id: string
          product_id: string
          qty: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          branch_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          product_id: string
          qty: number
          updated_at?: string
        }
        Update: {
          branch_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          product_id?: string
          qty?: number
          updated_at?: string
        }
        Relationships: []
      }
      product_options: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          kind: string
          name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          kind: string
          name: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: string
          name?: string
        }
        Relationships: []
      }
      product_transfers: {
        Row: {
          code: string | null
          created_at: string
          created_by: string | null
          date: string
          from_branch_id: string | null
          id: string
          notes: string | null
          product_id: string
          qty: number
          to_branch_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code?: string | null
          created_at?: string
          created_by?: string | null
          date?: string
          from_branch_id?: string | null
          id?: string
          notes?: string | null
          product_id: string
          qty: number
          to_branch_id?: string | null
          updated_at?: string
        }
        Update: {
          code?: string | null
          created_at?: string
          created_by?: string | null
          date?: string
          from_branch_id?: string | null
          id?: string
          notes?: string | null
          product_id?: string
          qty?: number
          to_branch_id?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      production_consumption: {
        Row: {
          code: string | null
          created_at: string
          created_by: string | null
          date: string
          id: string
          material_id: string
          notes: string | null
          order_id: string
          qty: number
          stage: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code?: string | null
          created_at?: string
          created_by?: string | null
          date?: string
          id?: string
          material_id: string
          notes?: string | null
          order_id: string
          qty: number
          stage?: string | null
          updated_at?: string
        }
        Update: {
          code?: string | null
          created_at?: string
          created_by?: string | null
          date?: string
          id?: string
          material_id?: string
          notes?: string | null
          order_id?: string
          qty?: number
          stage?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      production_orders: {
        Row: {
          branch_id: string | null
          code: string | null
          color: string | null
          completed_at: string | null
          created_at: string
          created_by: string | null
          date: string
          department: string
          due_date: string | null
          id: string
          notes: string | null
          output_product_id: string | null
          parent_order_id: string | null
          product_id: string
          production_path: string
          qty: number
          source_branch_id: string | null
          source_product_id: string | null
          stage: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          branch_id?: string | null
          code?: string | null
          color?: string | null
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          date?: string
          department?: string
          due_date?: string | null
          id?: string
          notes?: string | null
          output_product_id?: string | null
          parent_order_id?: string | null
          product_id: string
          production_path?: string
          qty: number
          source_branch_id?: string | null
          source_product_id?: string | null
          stage?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          branch_id?: string | null
          code?: string | null
          color?: string | null
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          date?: string
          department?: string
          due_date?: string | null
          id?: string
          notes?: string | null
          output_product_id?: string | null
          parent_order_id?: string | null
          product_id?: string
          production_path?: string
          qty?: number
          source_branch_id?: string | null
          source_product_id?: string | null
          stage?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      products: {
        Row: {
          active: boolean
          base_product_id: string | null
          branch_id: string | null
          category_id: string | null
          code: string | null
          color: string | null
          created_at: string
          created_by: string | null
          id: string
          image_url: string | null
          kind: string
          labor_cost: number
          model: string | null
          name: string
          notes: string | null
          opening_qty: number
          other_cost: number
          overhead_cost: number
          sale_price: number
          shape: string | null
          size: string | null
          unit: string
          updated_at: string
          wood: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          base_product_id?: string | null
          branch_id?: string | null
          category_id?: string | null
          code?: string | null
          color?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          image_url?: string | null
          kind?: string
          labor_cost?: number
          model?: string | null
          name: string
          notes?: string | null
          opening_qty?: number
          other_cost?: number
          overhead_cost?: number
          sale_price?: number
          shape?: string | null
          size?: string | null
          unit?: string
          updated_at?: string
          wood?: string | null
        }
        Update: {
          active?: boolean
          base_product_id?: string | null
          branch_id?: string | null
          category_id?: string | null
          code?: string | null
          color?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          image_url?: string | null
          kind?: string
          labor_cost?: number
          model?: string | null
          name?: string
          notes?: string | null
          opening_qty?: number
          other_cost?: number
          overhead_cost?: number
          sale_price?: number
          shape?: string | null
          size?: string | null
          unit?: string
          updated_at?: string
          wood?: string | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          email: string | null
          full_name: string | null
          id: string
          phone: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          full_name?: string | null
          id: string
          phone?: string | null
        }
        Update: {
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          phone?: string | null
        }
        Relationships: []
      }
      purchase_invoice_lines: {
        Row: {
          created_at: string
          entered_price: number | null
          entered_qty: number | null
          id: string
          invoice_id: string
          line_total: number | null
          material_id: string
          price: number
          qty: number
          unit_factor: number | null
          unit_label: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          entered_price?: number | null
          entered_qty?: number | null
          id?: string
          invoice_id: string
          line_total?: number | null
          material_id: string
          price?: number
          qty: number
          unit_factor?: number | null
          unit_label?: string | null
        }
        Update: {
          created_at?: string
          entered_price?: number | null
          entered_qty?: number | null
          id?: string
          invoice_id?: string
          line_total?: number | null
          material_id?: string
          price?: number
          qty?: number
          unit_factor?: number | null
          unit_label?: string | null
        }
        Relationships: []
      }
      purchase_invoices: {
        Row: {
          account_id: string | null
          branch_id: string | null
          code: string | null
          created_at: string
          created_by: string | null
          date: string
          discount: number
          id: string
          notes: string | null
          paid: number
          payment_type: string
          subtotal: number
          supplier_id: string
          supplier_ref: string | null
          total: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          account_id?: string | null
          branch_id?: string | null
          code?: string | null
          created_at?: string
          created_by?: string | null
          date?: string
          discount?: number
          id?: string
          notes?: string | null
          paid?: number
          payment_type?: string
          subtotal?: number
          supplier_id: string
          supplier_ref?: string | null
          total?: number | null
          updated_at?: string
        }
        Update: {
          account_id?: string | null
          branch_id?: string | null
          code?: string | null
          created_at?: string
          created_by?: string | null
          date?: string
          discount?: number
          id?: string
          notes?: string | null
          paid?: number
          payment_type?: string
          subtotal?: number
          supplier_id?: string
          supplier_ref?: string | null
          total?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      purchase_returns: {
        Row: {
          amount: number | null
          code: string | null
          created_at: string
          created_by: string | null
          date: string
          id: string
          invoice_id: string
          material_id: string
          notes: string | null
          price: number
          qty: number
          refund_account_id: string | null
          refund_amount: number
          supplier_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount?: number | null
          code?: string | null
          created_at?: string
          created_by?: string | null
          date?: string
          id?: string
          invoice_id: string
          material_id: string
          notes?: string | null
          price?: number
          qty: number
          refund_account_id?: string | null
          refund_amount?: number
          supplier_id?: string | null
          updated_at?: string
        }
        Update: {
          amount?: number | null
          code?: string | null
          created_at?: string
          created_by?: string | null
          date?: string
          id?: string
          invoice_id?: string
          material_id?: string
          notes?: string | null
          price?: number
          qty?: number
          refund_account_id?: string | null
          refund_amount?: number
          supplier_id?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      request_keys: {
        Row: {
          created_at: string
          endpoint: string
          key: string
          result_id: string | null
          txid: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          endpoint?: string
          key: string
          result_id?: string | null
          txid?: number
          user_id?: string
        }
        Update: {
          created_at?: string
          endpoint?: string
          key?: string
          result_id?: string | null
          txid?: number
          user_id?: string
        }
        Relationships: []
      }
      sales_invoice_lines: {
        Row: {
          created_at: string
          description: string | null
          id: string
          invoice_id: string
          line_total: number | null
          price: number
          product_id: string
          qty: number
          source_branch_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          invoice_id: string
          line_total?: number | null
          price?: number
          product_id: string
          qty: number
          source_branch_id?: string | null
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          invoice_id?: string
          line_total?: number | null
          price?: number
          product_id?: string
          qty?: number
          source_branch_id?: string | null
        }
        Relationships: []
      }
      sales_invoices: {
        Row: {
          account_id: string | null
          branch_id: string | null
          code: string | null
          created_at: string
          created_by: string | null
          customer_id: string
          date: string
          delivery_date: string | null
          discount: number
          id: string
          notes: string | null
          paid: number
          sale_type: string
          status: string
          subtotal: number
          total: number | null
          trade_in_amount: number
          trade_in_description: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          account_id?: string | null
          branch_id?: string | null
          code?: string | null
          created_at?: string
          created_by?: string | null
          customer_id: string
          date?: string
          delivery_date?: string | null
          discount?: number
          id?: string
          notes?: string | null
          paid?: number
          sale_type?: string
          status?: string
          subtotal?: number
          total?: number | null
          trade_in_amount?: number
          trade_in_description?: string | null
          updated_at?: string
        }
        Update: {
          account_id?: string | null
          branch_id?: string | null
          code?: string | null
          created_at?: string
          created_by?: string | null
          customer_id?: string
          date?: string
          delivery_date?: string | null
          discount?: number
          id?: string
          notes?: string | null
          paid?: number
          sale_type?: string
          status?: string
          subtotal?: number
          total?: number | null
          trade_in_amount?: number
          trade_in_description?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      sales_material_lines: {
        Row: {
          created_at: string
          description: string | null
          id: string
          invoice_id: string
          line_total: number | null
          material_id: string
          price: number
          qty: number
          unit_cost: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          invoice_id: string
          line_total?: never
          material_id: string
          price?: number
          qty: number
          unit_cost?: number
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          invoice_id?: string
          line_total?: never
          material_id?: string
          price?: number
          qty?: number
          unit_cost?: number
        }
        Relationships: [
          {
            foreignKeyName: "sales_material_lines_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "sales_invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_material_lines_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "v_sales_invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_material_lines_material_id_fkey"
            columns: ["material_id"]
            isOneToOne: false
            referencedRelation: "materials"
            referencedColumns: ["id"]
          },
        ]
      }
      sales_returns: {
        Row: {
          amount: number | null
          code: string | null
          created_at: string
          created_by: string | null
          customer_id: string | null
          date: string
          id: string
          invoice_id: string
          notes: string | null
          price: number
          product_id: string
          qty: number
          refund_account_id: string | null
          refund_amount: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount?: number | null
          code?: string | null
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          date?: string
          id?: string
          invoice_id: string
          notes?: string | null
          price?: number
          product_id: string
          qty: number
          refund_account_id?: string | null
          refund_amount?: number
          updated_at?: string
        }
        Update: {
          amount?: number | null
          code?: string | null
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          date?: string
          id?: string
          invoice_id?: string
          notes?: string | null
          price?: number
          product_id?: string
          qty?: number
          refund_account_id?: string | null
          refund_amount?: number
          updated_at?: string
        }
        Relationships: []
      }
      sales_service_lines: {
        Row: {
          amount: number
          cost: number
          created_at: string
          description: string
          id: string
          invoice_id: string
          line_total: number | null
          price: number
          qty: number
          service_order_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount?: number
          cost?: number
          created_at?: string
          description: string
          id?: string
          invoice_id: string
          line_total?: never
          price?: number
          qty?: number
          service_order_id?: string | null
        }
        Update: {
          amount?: number
          cost?: number
          created_at?: string
          description?: string
          id?: string
          invoice_id?: string
          line_total?: never
          price?: number
          qty?: number
          service_order_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sales_service_lines_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "sales_invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_service_lines_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "v_sales_invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_service_lines_service_order_id_fkey"
            columns: ["service_order_id"]
            isOneToOne: false
            referencedRelation: "service_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_service_lines_service_order_id_fkey"
            columns: ["service_order_id"]
            isOneToOne: false
            referencedRelation: "v_service_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      service_order_materials: {
        Row: {
          created_at: string
          id: string
          line_total: number | null
          material_id: string
          order_id: string
          qty: number
          unit_cost: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          line_total?: never
          material_id: string
          order_id: string
          qty: number
          unit_cost?: number
        }
        Update: {
          created_at?: string
          id?: string
          line_total?: never
          material_id?: string
          order_id?: string
          qty?: number
          unit_cost?: number
        }
        Relationships: [
          {
            foreignKeyName: "service_order_materials_material_id_fkey"
            columns: ["material_id"]
            isOneToOne: false
            referencedRelation: "materials"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_order_materials_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "service_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_order_materials_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "v_service_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      service_orders: {
        Row: {
          branch_id: string | null
          code: string | null
          created_at: string
          created_by: string | null
          customer_id: string
          date: string
          delivery_date: string | null
          id: string
          invoice_id: string | null
          item_description: string | null
          kind: string
          labor_cost: number
          labor_fee: number
          materials_total: number
          notes: string | null
          price: number
          status: string
          title: string
          total: number
          updated_at: string
          work_description: string | null
        }
        ComputedFields: never
        Insert: {
          branch_id?: string | null
          code?: string | null
          created_at?: string
          created_by?: string | null
          customer_id: string
          date?: string
          delivery_date?: string | null
          id?: string
          invoice_id?: string | null
          item_description?: string | null
          kind?: string
          labor_cost?: number
          labor_fee?: number
          materials_total?: number
          notes?: string | null
          price?: number
          status?: string
          title?: string
          total?: number
          updated_at?: string
          work_description?: string | null
        }
        Update: {
          branch_id?: string | null
          code?: string | null
          created_at?: string
          created_by?: string | null
          customer_id?: string
          date?: string
          delivery_date?: string | null
          id?: string
          invoice_id?: string | null
          item_description?: string | null
          kind?: string
          labor_cost?: number
          labor_fee?: number
          materials_total?: number
          notes?: string | null
          price?: number
          status?: string
          title?: string
          total?: number
          updated_at?: string
          work_description?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "service_orders_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_orders_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_orders_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "v_customer_balances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_orders_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "sales_invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_orders_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "v_sales_invoices"
            referencedColumns: ["id"]
          },
        ]
      }
      settings: {
        Row: {
          address: string | null
          company_name: string
          currency: string
          id: number
          invoice_note: string | null
          logo_data: string | null
          phone: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          company_name?: string
          currency?: string
          id?: number
          invoice_note?: string | null
          logo_data?: string | null
          phone?: string | null
          updated_at?: string
        }
        Update: {
          address?: string | null
          company_name?: string
          currency?: string
          id?: number
          invoice_note?: string | null
          logo_data?: string | null
          phone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      supplier_payments: {
        Row: {
          account_id: string
          amount: number
          code: string | null
          created_at: string
          created_by: string | null
          date: string
          id: string
          invoice_id: string | null
          notes: string | null
          supplier_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          account_id: string
          amount: number
          code?: string | null
          created_at?: string
          created_by?: string | null
          date?: string
          id?: string
          invoice_id?: string | null
          notes?: string | null
          supplier_id: string
          updated_at?: string
        }
        Update: {
          account_id?: string
          amount?: number
          code?: string | null
          created_at?: string
          created_by?: string | null
          date?: string
          id?: string
          invoice_id?: string | null
          notes?: string | null
          supplier_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      suppliers: {
        Row: {
          active: boolean
          address: string | null
          branch_id: string | null
          code: string | null
          created_at: string
          created_by: string | null
          id: string
          name: string
          notes: string | null
          opening_balance: number
          phone: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          address?: string | null
          branch_id?: string | null
          code?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          notes?: string | null
          opening_balance?: number
          phone?: string | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          address?: string | null
          branch_id?: string | null
          code?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          notes?: string | null
          opening_balance?: number
          phone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      transfers: {
        Row: {
          amount: number
          code: string | null
          created_at: string
          created_by: string | null
          date: string
          from_account_id: string
          id: string
          notes: string | null
          to_account_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          code?: string | null
          created_at?: string
          created_by?: string | null
          date?: string
          from_account_id: string
          id?: string
          notes?: string | null
          to_account_id: string
          updated_at?: string
        }
        Update: {
          amount?: number
          code?: string | null
          created_at?: string
          created_by?: string | null
          date?: string
          from_account_id?: string
          id?: string
          notes?: string | null
          to_account_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      units: {
        Row: {
          code: string | null
          created_at: string
          created_by: string | null
          id: string
          kind: string | null
          name: string
          notes: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: string | null
          name: string
          notes?: string | null
          updated_at?: string
        }
        Update: {
          code?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: string | null
          name?: string
          notes?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      used_items: {
        Row: {
          agreed_price: number
          branch_id: string | null
          code: string | null
          created_at: string
          created_by: string | null
          customer_id: string | null
          date: string
          description: string | null
          id: string
          invoice_id: string | null
          name: string
          notes: string | null
          received_date: string
          sale_price: number
          sold_invoice_id: string | null
          source_invoice_id: string | null
          status: string
          updated_at: string
          valuation: number
        }
        ComputedFields: never
        Insert: {
          agreed_price?: number
          branch_id?: string | null
          code?: string | null
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          date?: string
          description?: string | null
          id?: string
          invoice_id?: string | null
          name?: string
          notes?: string | null
          received_date?: string
          sale_price?: number
          sold_invoice_id?: string | null
          source_invoice_id?: string | null
          status?: string
          updated_at?: string
          valuation?: number
        }
        Update: {
          agreed_price?: number
          branch_id?: string | null
          code?: string | null
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          date?: string
          description?: string | null
          id?: string
          invoice_id?: string | null
          name?: string
          notes?: string | null
          received_date?: string
          sale_price?: number
          sold_invoice_id?: string | null
          source_invoice_id?: string | null
          status?: string
          updated_at?: string
          valuation?: number
        }
        Relationships: [
          {
            foreignKeyName: "used_items_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "used_items_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "used_items_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "v_customer_balances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "used_items_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "sales_invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "used_items_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "v_sales_invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "used_items_sold_invoice_id_fkey"
            columns: ["sold_invoice_id"]
            isOneToOne: false
            referencedRelation: "sales_invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "used_items_sold_invoice_id_fkey"
            columns: ["sold_invoice_id"]
            isOneToOne: false
            referencedRelation: "v_sales_invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "used_items_source_invoice_id_fkey"
            columns: ["source_invoice_id"]
            isOneToOne: false
            referencedRelation: "sales_invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "used_items_source_invoice_id_fkey"
            columns: ["source_invoice_id"]
            isOneToOne: false
            referencedRelation: "v_sales_invoices"
            referencedColumns: ["id"]
          },
        ]
      }
      user_page_blocks: {
        Row: {
          created_at: string
          id: string
          path: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          path: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          path?: string
          user_id?: string
        }
        Relationships: []
      }
      user_presence: {
        Row: {
          last_seen_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          last_seen_at?: string
          user_id: string
        }
        Update: {
          last_seen_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: string
          user_id?: string
        }
        Relationships: []
      }
      worker_drawings: {
        Row: {
          account_id: string
          amount: number
          code: string | null
          created_at: string
          created_by: string | null
          date: string
          id: string
          notes: string | null
          updated_at: string
          worker_id: string
        }
        ComputedFields: never
        Insert: {
          account_id: string
          amount: number
          code?: string | null
          created_at?: string
          created_by?: string | null
          date?: string
          id?: string
          notes?: string | null
          updated_at?: string
          worker_id: string
        }
        Update: {
          account_id?: string
          amount?: number
          code?: string | null
          created_at?: string
          created_by?: string | null
          date?: string
          id?: string
          notes?: string | null
          updated_at?: string
          worker_id?: string
        }
        Relationships: []
      }
      worker_payments: {
        Row: {
          account_id: string
          amount: number
          code: string | null
          created_at: string
          created_by: string | null
          date: string
          id: string
          notes: string | null
          updated_at: string
          worker_id: string
        }
        ComputedFields: never
        Insert: {
          account_id: string
          amount: number
          code?: string | null
          created_at?: string
          created_by?: string | null
          date?: string
          id?: string
          notes?: string | null
          updated_at?: string
          worker_id: string
        }
        Update: {
          account_id?: string
          amount?: number
          code?: string | null
          created_at?: string
          created_by?: string | null
          date?: string
          id?: string
          notes?: string | null
          updated_at?: string
          worker_id?: string
        }
        Relationships: []
      }
      worker_piece_jobs: {
        Row: {
          amount: number
          code: string | null
          created_at: string
          created_by: string | null
          customer_id: string | null
          date: string
          description: string
          id: string
          notes: string | null
          updated_at: string
          worker_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          code?: string | null
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          date?: string
          description: string
          id?: string
          notes?: string | null
          updated_at?: string
          worker_id: string
        }
        Update: {
          amount?: number
          code?: string | null
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          date?: string
          description?: string
          id?: string
          notes?: string | null
          updated_at?: string
          worker_id?: string
        }
        Relationships: []
      }
      worker_week_lines: {
        Row: {
          bonus: number
          created_at: string
          daily_wage: number
          days: number
          deduction: number
          drawing: number
          id: string
          wage: number | null
          week_id: string
          worker_id: string
        }
        ComputedFields: never
        Insert: {
          bonus?: number
          created_at?: string
          daily_wage?: number
          days?: number
          deduction?: number
          drawing?: number
          id?: string
          wage?: number | null
          week_id: string
          worker_id: string
        }
        Update: {
          bonus?: number
          created_at?: string
          daily_wage?: number
          days?: number
          deduction?: number
          drawing?: number
          id?: string
          wage?: number | null
          week_id?: string
          worker_id?: string
        }
        Relationships: []
      }
      worker_weeks: {
        Row: {
          account_id: string | null
          code: string | null
          created_at: string
          created_by: string | null
          id: string
          notes: string | null
          updated_at: string
          week_end: string
          week_start: string
        }
        ComputedFields: never
        Insert: {
          account_id?: string | null
          code?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          notes?: string | null
          updated_at?: string
          week_end?: string
          week_start?: string
        }
        Update: {
          account_id?: string | null
          code?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          notes?: string | null
          updated_at?: string
          week_end?: string
          week_start?: string
        }
        Relationships: []
      }
      workers: {
        Row: {
          active: boolean
          branch_id: string | null
          code: string | null
          created_at: string
          created_by: string | null
          daily_wage: number
          id: string
          job: string | null
          name: string
          opening_balance: number
          phone: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          branch_id?: string | null
          code?: string | null
          created_at?: string
          created_by?: string | null
          daily_wage?: number
          id?: string
          job?: string | null
          name: string
          opening_balance?: number
          phone?: string | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          branch_id?: string | null
          code?: string | null
          created_at?: string
          created_by?: string | null
          daily_wage?: number
          id?: string
          job?: string | null
          name?: string
          opening_balance?: number
          phone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      account_movements_base: {
        Row: {
          account_id: string | null
          amount_in: number | null
          amount_out: number | null
          created_at: string | null
          date: string | null
          description: string | null
          source: string | null
          source_id: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_account_balances: {
        Row: {
          active: boolean | null
          balance: number | null
          branch_id: string | null
          code: string | null
          holder: string | null
          id: string | null
          kind: string | null
          name: string | null
          notes: string | null
          opening_balance: number | null
          total_in: number | null
          total_out: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_account_movements: {
        Row: {
          account_id: string | null
          amount_in: number | null
          amount_out: number | null
          created_at: string | null
          date: string | null
          description: string | null
          source: string | null
          source_id: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_consumption: {
        Row: {
          code: string | null
          color: string | null
          conversion_factor: number | null
          cost: number | null
          created_at: string | null
          created_by: string | null
          date: string | null
          department: string | null
          id: string | null
          material_id: string | null
          material_name: string | null
          notes: string | null
          order_code: string | null
          order_id: string | null
          product_id: string | null
          product_name: string | null
          qty: number | null
          stage: string | null
          unit_cost: number | null
          updated_at: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_custom_orders: {
        Row: {
          agreed_price: number | null
          branch_id: string | null
          branch_name: string | null
          code: string | null
          color: string | null
          created_at: string | null
          created_by: string | null
          customer_id: string | null
          customer_name: string | null
          customer_phone: string | null
          date: string | null
          delivery_date: string | null
          deposit: number | null
          deposit_account_id: string | null
          deposit_account_id_r: string | null
          deposit_amount: number | null
          id: string | null
          invoice_id: string | null
          measurements: string | null
          notes: string | null
          product_id: string | null
          production_order_id: string | null
          qty: number | null
          remaining: number | null
          specs: string | null
          status: string | null
          title: string | null
          total_price: number | null
          updated_at: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "custom_orders_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "custom_orders_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "custom_orders_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "v_customer_balances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "custom_orders_deposit_account_id_fkey"
            columns: ["deposit_account_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "custom_orders_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "sales_invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "custom_orders_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "v_sales_invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "custom_orders_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "custom_orders_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_product_assembly_costs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "custom_orders_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_product_costs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "custom_orders_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_product_stage_costs"
            referencedColumns: ["base_id"]
          },
          {
            foreignKeyName: "custom_orders_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_product_stage_costs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "custom_orders_production_order_id_fkey"
            columns: ["production_order_id"]
            isOneToOne: false
            referencedRelation: "production_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "custom_orders_production_order_id_fkey"
            columns: ["production_order_id"]
            isOneToOne: false
            referencedRelation: "v_production_order_costs"
            referencedColumns: ["id"]
          },
        ]
      }
      v_customer_balances: {
        Row: {
          active: boolean | null
          balance: number | null
          branch_id: string | null
          code: string | null
          id: string | null
          invoices_count: number | null
          name: string | null
          opening_balance: number | null
          phone: string | null
          total_charges: number | null
          total_payments: number | null
          total_sales: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_customer_ledger: {
        Row: {
          charge: number | null
          created_at: string | null
          customer_id: string | null
          date: string | null
          description: string | null
          payment: number | null
          source: string | null
          source_id: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_loan_balances: {
        Row: {
          active: boolean | null
          balance: number | null
          code: string | null
          id: string | null
          name: string | null
          notes: string | null
          opening_balance: number | null
          phone: string | null
          total_given: number | null
          total_repaid: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_material_stock: {
        Row: {
          active: boolean | null
          category_id: string | null
          code: string | null
          consumed_usage_qty: number | null
          conversion_factor: number | null
          id: string | null
          image_url: string | null
          location: string | null
          min_qty: number | null
          name: string | null
          notes: string | null
          opening_qty: number | null
          packs: Json | null
          purchase_unit_id: string | null
          purchased_qty: number | null
          returned_qty: number | null
          stage: string | null
          stock: number | null
          stock_value: number | null
          tracking: string | null
          unit_cost: number | null
          usage_unit_id: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_product_assembly_costs: {
        Row: {
          code: string | null
          component_cost: number | null
          id: string | null
          name: string | null
          unit_cost: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_product_branch_stock: {
        Row: {
          active: boolean | null
          base_product_id: string | null
          branch_id: string | null
          branch_name: string | null
          category_id: string | null
          code: string | null
          color: string | null
          kind: string | null
          model: string | null
          name: string | null
          product_id: string | null
          sale_price: number | null
          stock: number | null
          unit: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_product_costs: {
        Row: {
          code: string | null
          id: string | null
          labor_cost: number | null
          material_cost: number | null
          name: string | null
          other_cost: number | null
          overhead_cost: number | null
          sale_price: number | null
          unit_cost: number | null
          unit_margin: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_product_stage_costs: {
        Row: {
          base_id: string | null
          base_product_id: string | null
          carpentry_actual: boolean | null
          carpentry_planned_cost: number | null
          carpentry_unit_cost: number | null
          code: string | null
          color: string | null
          id: string | null
          model: string | null
          name: string | null
          other_unit_cost: number | null
          painted_qty: number | null
          painting_unit_cost: number | null
          sale_price: number | null
          sanded_qty: number | null
          total_unit_cost: number | null
          unit_margin: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_product_stock: {
        Row: {
          active: boolean | null
          base_product_id: string | null
          branch_id: string | null
          category_id: string | null
          code: string | null
          color: string | null
          id: string | null
          kind: string | null
          model: string | null
          name: string | null
          opening_qty: number | null
          produced_qty: number | null
          reserved_qty: number | null
          returned_qty: number | null
          sale_price: number | null
          size: string | null
          sold_qty: number | null
          stock: number | null
          unit: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_production_order_costs: {
        Row: {
          branch_id: string | null
          code: string | null
          color: string | null
          completed_at: string | null
          date: string | null
          department: string | null
          id: string | null
          material_cost: number | null
          material_unit_cost: number | null
          output_product_id: string | null
          product_id: string | null
          qty: number | null
          stage: string | null
          status: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_production_stage_stock: {
        Row: {
          active: boolean | null
          branch_id: string | null
          branch_name: string | null
          code: string | null
          in_carpentry: number | null
          in_painting: number | null
          model: string | null
          name: string | null
          product_id: string | null
          ready_for_paint: number | null
          size: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_purchase_invoice_lines: {
        Row: {
          branch_id: string | null
          created_at: string | null
          date: string | null
          entered_price: number | null
          entered_qty: number | null
          id: string | null
          invoice_code: string | null
          invoice_id: string | null
          line_total: number | null
          material_code: string | null
          material_id: string | null
          material_name: string | null
          price: number | null
          qty: number | null
          supplier_id: string | null
          unit_factor: number | null
          unit_label: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_purchase_invoices: {
        Row: {
          account_id: string | null
          account_name: string | null
          branch_id: string | null
          branch_name: string | null
          code: string | null
          created_at: string | null
          created_by: string | null
          date: string | null
          discount: number | null
          id: string | null
          notes: string | null
          paid: number | null
          payment_type: string | null
          payments_amount: number | null
          remaining: number | null
          returns_amount: number | null
          subtotal: number | null
          supplier_id: string | null
          supplier_name: string | null
          supplier_ref: string | null
          total: number | null
          updated_at: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_sales_invoice_lines: {
        Row: {
          base_product_id: string | null
          branch_id: string | null
          color: string | null
          created_at: string | null
          customer_id: string | null
          date: string | null
          description: string | null
          id: string | null
          invoice_code: string | null
          invoice_id: string | null
          line_total: number | null
          model: string | null
          price: number | null
          product_code: string | null
          product_id: string | null
          product_name: string | null
          qty: number | null
          sale_type: string | null
          source_branch_id: string | null
          source_branch_name: string | null
          status: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_sales_invoices: {
        Row: {
          account_id: string | null
          account_name: string | null
          branch_id: string | null
          branch_name: string | null
          code: string | null
          created_at: string | null
          created_by: string | null
          customer_id: string | null
          customer_name: string | null
          customer_phone: string | null
          date: string | null
          delivery_date: string | null
          discount: number | null
          id: string | null
          notes: string | null
          paid: number | null
          receipts_amount: number | null
          remaining: number | null
          returns_amount: number | null
          sale_type: string | null
          status: string | null
          subtotal: number | null
          total: number | null
          trade_in_amount: number | null
          trade_in_description: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_sales_material_lines: {
        Row: {
          branch_id: string | null
          cost: number | null
          created_at: string | null
          customer_id: string | null
          date: string | null
          id: string | null
          invoice_code: string | null
          invoice_id: string | null
          line_total: number | null
          material_code: string | null
          material_id: string | null
          material_name: string | null
          price: number | null
          qty: number | null
          status: string | null
          unit_cost: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "sales_material_lines_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "sales_invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_material_lines_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "v_sales_invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_material_lines_material_id_fkey"
            columns: ["material_id"]
            isOneToOne: false
            referencedRelation: "materials"
            referencedColumns: ["id"]
          },
        ]
      }
      v_sales_service_lines: {
        Row: {
          amount: number | null
          branch_id: string | null
          cost: number | null
          created_at: string | null
          customer_id: string | null
          date: string | null
          description: string | null
          id: string | null
          invoice_code: string | null
          invoice_id: string | null
          service_order_id: string | null
          status: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "sales_service_lines_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "sales_invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_service_lines_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "v_sales_invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_service_lines_service_order_id_fkey"
            columns: ["service_order_id"]
            isOneToOne: false
            referencedRelation: "service_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_service_lines_service_order_id_fkey"
            columns: ["service_order_id"]
            isOneToOne: false
            referencedRelation: "v_service_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      v_service_orders: {
        Row: {
          branch_id: string | null
          branch_name: string | null
          code: string | null
          created_at: string | null
          created_by: string | null
          customer_id: string | null
          customer_name: string | null
          customer_phone: string | null
          date: string | null
          delivery_date: string | null
          id: string | null
          invoice_code: string | null
          invoice_id: string | null
          item_description: string | null
          kind: string | null
          labor_cost: number | null
          labor_fee: number | null
          margin: number | null
          materials_cost: number | null
          materials_total: number | null
          notes: string | null
          price: number | null
          status: string | null
          title: string | null
          total: number | null
          total_cost: number | null
          updated_at: string | null
          work_description: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "service_orders_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_orders_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_orders_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "v_customer_balances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_orders_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "sales_invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_orders_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "v_sales_invoices"
            referencedColumns: ["id"]
          },
        ]
      }
      v_supplier_balances: {
        Row: {
          active: boolean | null
          balance: number | null
          branch_id: string | null
          code: string | null
          id: string | null
          invoices_count: number | null
          name: string | null
          opening_balance: number | null
          phone: string | null
          total_charges: number | null
          total_payments: number | null
          total_purchases: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_supplier_ledger: {
        Row: {
          charge: number | null
          created_at: string | null
          date: string | null
          description: string | null
          payment: number | null
          source: string | null
          source_id: string | null
          supplier_id: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_used_items: {
        Row: {
          agreed_price: number | null
          branch_id: string | null
          branch_name: string | null
          code: string | null
          created_at: string | null
          created_by: string | null
          customer_id: string | null
          customer_name: string | null
          date: string | null
          description: string | null
          id: string | null
          invoice_code: string | null
          invoice_id: string | null
          name: string | null
          notes: string | null
          received_date: string | null
          sale_price: number | null
          sold_invoice_id: string | null
          source_invoice_id: string | null
          status: string | null
          updated_at: string | null
          valuation: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "used_items_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "used_items_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "used_items_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "v_customer_balances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "used_items_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "sales_invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "used_items_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "v_sales_invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "used_items_sold_invoice_id_fkey"
            columns: ["sold_invoice_id"]
            isOneToOne: false
            referencedRelation: "sales_invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "used_items_sold_invoice_id_fkey"
            columns: ["sold_invoice_id"]
            isOneToOne: false
            referencedRelation: "v_sales_invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "used_items_source_invoice_id_fkey"
            columns: ["source_invoice_id"]
            isOneToOne: false
            referencedRelation: "sales_invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "used_items_source_invoice_id_fkey"
            columns: ["source_invoice_id"]
            isOneToOne: false
            referencedRelation: "v_sales_invoices"
            referencedColumns: ["id"]
          },
        ]
      }
      v_worker_balances: {
        Row: {
          active: boolean | null
          balance: number | null
          branch_id: string | null
          code: string | null
          daily_wage: number | null
          id: string | null
          job: string | null
          name: string | null
          opening_balance: number | null
          phone: string | null
          total_days: number | null
          total_earned: number | null
          total_paid: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_worker_ledger: {
        Row: {
          charge: number | null
          created_at: string | null
          date: string | null
          description: string | null
          payment: number | null
          source: string | null
          source_id: string | null
          worker_id: string | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      account_balance_rows: {
        Args: Record<PropertyKey, never>
        Returns: {
          active: boolean
          balance: number
          branch_id: string
          code: string
          holder: string
          id: string
          kind: string
          name: string
          notes: string
          opening_balance: number
          total_in: number
          total_out: number
        }[]
      }
      account_movement_rows: {
        Args: Record<PropertyKey, never>
        Returns: {
          account_id: string | null
          amount_in: number | null
          amount_out: number | null
          created_at: string | null
          date: string | null
          description: string | null
          source: string | null
          source_id: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "account_movements_base"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      assert_account_balance: { Args: { _account: string }; Returns: undefined }
      assert_material_stock: { Args: { _material: string }; Returns: undefined }
      assert_paint_ready: {
        Args: { _branch: string; _product: string }
        Returns: undefined
      }
      assert_product_bucket: {
        Args: { _branch: string; _product: string }
        Returns: undefined
      }
      assert_product_stock: { Args: { _product: string }; Returns: undefined }
      can_delete:
        | { Args: Record<PropertyKey, never>; Returns: boolean }
        | { Args: { _section: string }; Returns: boolean }
      can_read: { Args: { _section: string }; Returns: boolean }
      can_write: { Args: { _section: string }; Returns: boolean }
      complete_production_order: {
        Args: { _order: string; _qty: number }
        Returns: string
      }
      download_business_backup: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      ensure_product_variant: {
        Args: { _base: string; _color: string }
        Returns: string
      }
      has_role: { Args: { _role: string; _user_id: string }; Returns: boolean }
      is_member: { Args: { _user_id?: string }; Returns: boolean }
      issue_service_invoice: {
        Args: { _account: string; _order: string; _paid: number }
        Returns: string
      }
      manager_activity: {
        Args: { _since: string }
        Returns: {
          action: string
          created_at: string
          id: number
          record_code: string
          table_name: string
          user_email: string
        }[]
      }
      material_stock_rows: {
        Args: Record<PropertyKey, never>
        Returns: {
          active: boolean
          category_id: string
          code: string
          consumed_usage_qty: number
          conversion_factor: number
          id: string
          location: string
          min_qty: number
          name: string
          opening_qty: number
          purchase_unit_id: string
          purchased_qty: number
          returned_qty: number
          stage: string
          stock: number
          stock_value: number
          unit_cost: number
          usage_unit_id: string
        }[]
      }
      product_branch_stock_rows: {
        Args: Record<PropertyKey, never>
        Returns: {
          active: boolean
          branch_id: string
          branch_name: string
          category_id: string
          code: string
          name: string
          product_id: string
          sale_price: number
          stock: number
          unit: string
        }[]
      }
      product_stock_rows: {
        Args: Record<PropertyKey, never>
        Returns: {
          active: boolean
          branch_id: string
          category_id: string
          code: string
          id: string
          kind: string
          name: string
          opening_qty: number
          produced_qty: number
          reserved_qty: number
          returned_qty: number
          sale_price: number
          size: string
          sold_qty: number
          stock: number
          unit: string
        }[]
      }
      product_variant_name: {
        Args: { _color: string; _model: string; _name: string }
        Returns: string
      }
      production_stage_rows: {
        Args: Record<PropertyKey, never>
        Returns: {
          branch_id: string
          in_carpentry: number
          in_painting: number
          product_id: string
          ready_for_paint: number
        }[]
      }
      recent_activity: {
        Args: { _since: string }
        Returns: {
          created_at: string
          id: number
          record_code: string
          table_name: string
          user_email: string
        }[]
      }
      reset_all_data: { Args: { _confirm: string }; Returns: undefined }
      save_custom_order: { Args: { p: Json }; Returns: string }
      save_product_bom: {
        Args: { _lines: Json; _product: string }
        Returns: undefined
      }
      save_product_full: { Args: { p: Json }; Returns: string }
      save_product_opening: { Args: { p: Json }; Returns: undefined }
      save_production_order: { Args: { p: Json }; Returns: string }
      save_program_settings: { Args: { p: Json }; Returns: undefined }
      save_purchase_invoice: { Args: { p: Json }; Returns: string }
      save_sales_invoice: { Args: { p: Json }; Returns: string }
      save_service_order: { Args: { p: Json }; Returns: string }
      save_worker_week: { Args: { p: Json }; Returns: string }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
