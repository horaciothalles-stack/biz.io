export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  public: {
    Tables: {
      agenda_events: {
        Row: {
          id: string
          user_id: string
          title: string
          date: string
          time: string
          description: string | null
          created_at: string | null
          client_name: string
          service: string
          value: number
        }
        Insert: {
          id?: string
          user_id: string
          title: string
          date: string
          time: string
          description?: string | null
          created_at?: string | null
          client_name: string
          service: string
          value: number
        }
        Update: {
          id?: string
          user_id?: string
          title?: string
          date?: string
          time?: string
          description?: string | null
          created_at?: string | null
          client_name?: string
          service?: string
          value?: number
        }
        Relationships: []
      }
      booking_settings: {
        Row: {
          id: string
          user_id: string
          available_days: string[]
          open_time: string
          close_time: string
          slot_duration: number
          max_per_slot: number
          whatsapp: string
          active: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id: string
          available_days: string[]
          open_time: string
          close_time: string
          slot_duration: number
          max_per_slot: number
          whatsapp: string
          active?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          available_days?: string[]
          open_time?: string
          close_time?: string
          slot_duration?: number
          max_per_slot?: number
          whatsapp?: string
          active?: boolean
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      bookings: {
        Row: {
          id: string
          owner_id: string
          client_name: string
          client_email: string
          client_whatsapp: string
          service: string
          date: string
          time: string
          value: number
          status: string
          agenda_event_id: string | null
          created_at: string
        }
        Insert: {
          id?: string
          owner_id: string
          client_name: string
          client_email: string
          client_whatsapp: string
          service: string
          date: string
          time: string
          value: number
          status?: string
          agenda_event_id?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          owner_id?: string
          client_name?: string
          client_email?: string
          client_whatsapp?: string
          service?: string
          date?: string
          time?: string
          value?: number
          status?: string
          agenda_event_id?: string | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "bookings_agenda_event_id_fkey"
            columns: ["agenda_event_id"]
            isOneToOne: false
            referencedRelation: "agenda_events"
            referencedColumns: ["id"]
          },
        ]
      }
      categories: {
        Row: {
          id: string
          user_id: string
          name: string
          type: string
          created_at: string | null
        }
        Insert: {
          id?: string
          user_id: string
          name: string
          type: string
          created_at?: string | null
        }
        Update: {
          id?: string
          user_id?: string
          name?: string
          type?: string
          created_at?: string | null
        }
        Relationships: []
      }
      clients: {
        Row: {
          id: string
          user_id: string
          name: string
          phone: string
          email: string
          whatsapp: string
          last_appointment: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id: string
          name: string
          phone: string
          email: string
          whatsapp: string
          last_appointment?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          name?: string
          phone?: string
          email?: string
          whatsapp?: string
          last_appointment?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      monthly_goals: {
        Row: {
          id: string
          user_id: string
          month: string
          revenue_target: number
          created_at: string | null
        }
        Insert: {
          id?: string
          user_id: string
          month: string
          revenue_target: number
          created_at?: string | null
        }
        Update: {
          id?: string
          user_id?: string
          month?: string
          revenue_target?: number
          created_at?: string | null
        }
        Relationships: []
      }
      products: {
        Row: {
          id: string
          user_id: string
          name: string
          price: number
          type: string
          category_id: string | null
          created_at: string | null
        }
        Insert: {
          id?: string
          user_id: string
          name: string
          price: number
          type: string
          category_id?: string | null
          created_at?: string | null
        }
        Update: {
          id?: string
          user_id?: string
          name?: string
          price?: number
          type?: string
          category_id?: string | null
          created_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "products_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          id: string
          user_id: string
          business_name: string | null
          logo_url: string | null
          theme_color: string | null
          is_dark_mode: boolean | null
          plan: string
          trial_ends_at: string | null
          slug: string | null
          whatsapp: string
          trial_plan: string
        }
        Insert: {
          id?: string
          user_id: string
          business_name?: string | null
          logo_url?: string | null
          theme_color?: string | null
          is_dark_mode?: boolean | null
          plan?: string
          trial_ends_at?: string | null
          slug?: string | null
          whatsapp?: string
          trial_plan?: string
        }
        Update: {
          id?: string
          user_id?: string
          business_name?: string | null
          logo_url?: string | null
          theme_color?: string | null
          is_dark_mode?: boolean | null
          plan?: string
          trial_ends_at?: string | null
          slug?: string | null
          whatsapp?: string
          trial_plan?: string
        }
        Relationships: []
      }
      quotes: {
        Row: {
          id: string
          user_id: string
          number: number
          client_id: string | null
          client_name: string
          client_phone: string
          client_email: string
          status: string
          issue_date: string
          valid_until: string | null
          discount: number
          total: number
          notes: string
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id: string
          number?: number
          client_id?: string | null
          client_name: string
          client_phone?: string
          client_email?: string
          status?: string
          issue_date?: string
          valid_until?: string | null
          discount?: number
          total?: number
          notes?: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          number?: number
          client_id?: string | null
          client_name?: string
          client_phone?: string
          client_email?: string
          status?: string
          issue_date?: string
          valid_until?: string | null
          discount?: number
          total?: number
          notes?: string
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      quote_items: {
        Row: {
          id: string
          quote_id: string
          user_id: string
          position: number
          description: string
          quantity: number
          unit_price: number
        }
        Insert: {
          id?: string
          quote_id: string
          user_id: string
          position?: number
          description: string
          quantity?: number
          unit_price?: number
        }
        Update: {
          id?: string
          quote_id?: string
          user_id?: string
          position?: number
          description?: string
          quantity?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "quote_items_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: false
            referencedRelation: "quotes"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          id: string
          user_id: string
          number: number
          quote_id: string | null
          client_id: string | null
          client_name: string
          client_phone: string
          client_email: string
          status: string
          issue_date: string
          delivery_date: string | null
          discount: number
          total: number
          amount_paid: number
          notes: string
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id: string
          number?: number
          quote_id?: string | null
          client_id?: string | null
          client_name: string
          client_phone?: string
          client_email?: string
          status?: string
          issue_date?: string
          delivery_date?: string | null
          discount?: number
          total?: number
          amount_paid?: number
          notes?: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          number?: number
          quote_id?: string | null
          client_id?: string | null
          client_name?: string
          client_phone?: string
          client_email?: string
          status?: string
          issue_date?: string
          delivery_date?: string | null
          discount?: number
          total?: number
          amount_paid?: number
          notes?: string
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "orders_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: false
            referencedRelation: "quotes"
            referencedColumns: ["id"]
          },
        ]
      }
      order_items: {
        Row: {
          id: string
          order_id: string
          user_id: string
          position: number
          description: string
          quantity: number
          unit_price: number
        }
        Insert: {
          id?: string
          order_id: string
          user_id: string
          position?: number
          description: string
          quantity?: number
          unit_price?: number
        }
        Update: {
          id?: string
          order_id?: string
          user_id?: string
          position?: number
          description?: string
          quantity?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      transactions: {
        Row: {
          id: string
          user_id: string
          type: string
          amount: number
          description: string | null
          category_id: string | null
          date: string
          created_at: string | null
          category: string | null
        }
        Insert: {
          id?: string
          user_id: string
          type: string
          amount: number
          description?: string | null
          category_id?: string | null
          date: string
          created_at?: string | null
          category?: string | null
        }
        Update: {
          id?: string
          user_id?: string
          type?: string
          amount?: number
          description?: string | null
          category_id?: string | null
          date?: string
          created_at?: string | null
          category?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "transactions_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DefaultSchema = Database[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof Database },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof Database
  }
    ? keyof (Database[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        Database[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof Database }
  ? (Database[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      Database[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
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
    | { schema: keyof Database },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof Database
  }
    ? keyof Database[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof Database }
  ? Database[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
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
    | { schema: keyof Database },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof Database
  }
    ? keyof Database[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof Database }
  ? Database[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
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
    | { schema: keyof Database },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof Database
  }
    ? keyof Database[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof Database }
  ? Database[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof Database },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof Database
  }
    ? keyof Database[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof Database }
  ? Database[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never